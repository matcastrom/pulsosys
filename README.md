# pulsosys

Aplicación web para que administradores de sistemas registren y monitoricen
servicios. Permite crear una cuenta, guardar servicios por usuario y comprobarlos
manualmente. La revisión automática está preparada y requiere configurar el
despliegue y el scheduler de Supabase. Las alertas por correo están pendientes.

## Requisitos

- Node.js LTS y npm
- Un proyecto Supabase

## Desarrollo local

1. Instala las dependencias con `npm install`.
2. Copia `.env.example` a `.env.local` y completa la URL y la clave publishable
   de Supabase. No subas `.env.local` a Git.
3. En Supabase, configura **Authentication → URL Configuration**:
   - Site URL: `http://localhost:3000`
   - Redirect URL: `http://localhost:3000/auth/callback`
4. Inicia el servidor con `npm run dev` y abre `http://localhost:3000`.

En PowerShell, si la política de ejecución bloquea `npm.ps1`, usa
`npm.cmd run dev`.

## Esquema de Supabase

La tabla `public.services` guarda los servicios de cada usuario. Activa Row Level
Security y crea una política que permita a cada usuario gestionar solo las filas
cuyo `owner_id` coincide con `auth.uid()`:

```sql
create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) > 0),
  url text not null check (url ~ '^https?://'),
  created_at timestamptz not null default now(),
  last_checked_at timestamptz,
  last_is_up boolean,
  last_latency_ms integer,
  last_status_code integer,
  monitoring_enabled boolean not null default false
);

create index if not exists services_owner_id_created_at_idx
  on public.services (owner_id, created_at desc);

grant select, insert, update, delete on table public.services to authenticated;

alter table public.services enable row level security;

create policy "Users can manage their own services"
  on public.services
  for all
  to authenticated
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

create table if not exists public.service_checks (
  id uuid primary key default gen_random_uuid(),
  service_id uuid not null references public.services(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  status_code integer check (status_code between 100 and 599),
  latency_ms integer not null check (latency_ms >= 0),
  is_up boolean not null,
  checked_at timestamptz not null default now()
);

create index if not exists service_checks_owner_checked_idx
  on public.service_checks (owner_id, checked_at desc);

create index if not exists service_checks_service_checked_idx
  on public.service_checks (service_id, checked_at desc);

grant select, insert on table public.service_checks to authenticated;

alter table public.service_checks enable row level security;

create policy "Users can view their own service checks"
  on public.service_checks
  for select
  to authenticated
  using (auth.uid() = owner_id);

create policy "Users can record checks for their own services"
  on public.service_checks
  for insert
  to authenticated
  with check (
    auth.uid() = owner_id
    and exists (
      select 1
      from public.services
      where services.id = service_checks.service_id
        and services.owner_id = auth.uid()
    )
  );
```

Si `services` ya existe, añade las columnas para guardar el último resultado
ejecutando esta consulta:

```sql
alter table public.services
  add column if not exists last_checked_at timestamptz,
  add column if not exists last_is_up boolean,
  add column if not exists last_latency_ms integer,
  add column if not exists last_status_code integer,
  add column if not exists monitoring_enabled boolean not null default false;
```

La política RLS se crea una sola vez. Las operaciones normales usan la sesión
autenticada; únicamente el endpoint programado usa una clave secreta de servidor.
La tabla `service_checks` guarda cada resultado y se elimina en cascada cuando se
borra su servicio.

## Comprobaciones automáticas

Cada servicio empieza con la revisión automática desactivada. Actívala solo si
tienes autorización para monitorizar el dominio. El job consulta hasta 10
servicios pendientes cada 15 minutos. Las peticiones siguen limitadas a IPv4
públicas, `HEAD`, puertos HTTP/HTTPS estándar y sin redirecciones.

Para producción, configura en Vercel las variables de servidor `SUPABASE_SECRET_KEY`
y `CRON_SECRET`. La clave secreta de Supabase nunca debe tener el prefijo
`NEXT_PUBLIC_`. Después despliega la aplicación y habilita `pg_cron`, `pg_net` y
Vault en Supabase. Guarda el dominio de Vercel y el mismo `CRON_SECRET` en Vault:

```sql
select vault.create_secret('https://TU-DOMINIO.vercel.app', 'pulsosys_app_url');
select vault.create_secret('EL-MISMO-CRON_SECRET-DE-VERCEL', 'pulsosys_cron_secret');
```

Programa la llamada cada 15 minutos:

```sql
select cron.schedule(
  'pulsosys-check-services',
  '*/15 * * * *',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'pulsosys_app_url')
      || '/api/cron/check-services',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' ||
        (select decrypted_secret from vault.decrypted_secrets where name = 'pulsosys_cron_secret')
    ),
    body := '{}'::jsonb
  );
  $$
);
```

El endpoint programado exige el secreto y usa una clave de Supabase solo en el
servidor. No publiques estos valores ni los compartas en el chat.

## Comprobaciones manuales

Cada servicio tiene un botón **Comprobar ahora**. Hace una única petición `HEAD`
a un dominio que resuelve a IPv4 pública, sin seguir redirecciones, y limita la
comprobación a una cada 30 segundos por servicio. Solo se admiten los puertos
HTTP/HTTPS estándar. Comprueba únicamente servicios que tengas autorización
para monitorizar. El resultado más reciente se guarda en la misma fila y en el
historial.

## Comprobaciones

- `npm run lint`
- `npm run build`
