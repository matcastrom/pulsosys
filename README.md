# PulsoSys

Aplicación web en desarrollo para que un SysAdmin pueda registrar servicios,
comprobar endpoints HTTP, consultar incidentes y exportar informes técnicos.

> Estado actual: esqueleto inicial de Next.js. Aún no incluye autenticación,
conexión a PostgreSQL ni comprobaciones de servicios.

## Stack previsto

- Next.js y TypeScript
- Supabase para PostgreSQL y autenticación
- Vitest para pruebas unitarias
- Playwright para pruebas end-to-end
- Vercel para despliegue

## Ejecución local

Requisitos: Node.js LTS y npm.

```bash
npm install
npm run dev
```

Abre <http://localhost:3000>. Para compilar y revisar el código:

```bash
npm run build
npm run lint
```

## Variables de entorno

Duplica `.env.example` como `.env.local` cuando se configure Supabase. No
incluyas credenciales reales en Git ni las compartas públicamente.

## Funcionalidades previstas

1. Registro e inicio de sesión.
2. Alta, edición y eliminación de servicios monitorizados.
3. Comprobaciones HTTP con historial de latencia y cambios de estado.
4. Registro y consulta de incidentes.
5. Exportación de informes técnicos en CSV o JSON.

La arquitectura, el modelo de datos, las rutas, las pruebas y el despliegue se
documentarán a medida que se implementen.
