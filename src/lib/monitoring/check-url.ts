import { resolve4 } from "node:dns/promises";
import { request as httpRequest } from "node:http";
import type { LookupFunction } from "node:net";
import { isIP } from "node:net";
import { request as httpsRequest } from "node:https";

type ProbeResult =
  | {
      statusCode: number;
      latencyMs: number;
      isUp: boolean;
    }
  | {
      statusCode: null;
      latencyMs: number;
      isUp: false;
    };

export type UrlCheckResult =
  | { result: ProbeResult }
  | { error: string };

function isPublicIpv4(address: string) {
  if (isIP(address) !== 4) {
    return false;
  }

  const [first, second, third] = address.split(".").map(Number);

  return !(
    first === 0 ||
    first === 10 ||
    first === 127 ||
    first >= 224 ||
    (first === 100 && second >= 64 && second <= 127) ||
    (first === 169 && second === 254) ||
    (first === 172 && second >= 16 && second <= 31) ||
    (first === 192 && second === 0 && third === 0) ||
    (first === 192 && second === 0 && third === 2) ||
    (first === 192 && second === 88 && third === 99) ||
    (first === 192 && second === 168) ||
    (first === 198 && (second === 18 || second === 19)) ||
    (first === 198 && second === 51 && third === 100) ||
    (first === 203 && second === 0 && third === 113)
  );
}

function notAllowedTarget(hostname: string) {
  const normalizedHost = hostname.toLowerCase();
  const localSuffixes = [
    ".localhost",
    ".local",
    ".internal",
    ".test",
    ".invalid",
    ".home.arpa",
    ".onion",
  ];

  return (
    isIP(normalizedHost) !== 0 ||
    !normalizedHost.includes(".") ||
    localSuffixes.some((suffix) => normalizedHost.endsWith(suffix))
  );
}

export async function checkPublicUrl(rawUrl: string): Promise<UrlCheckResult> {
  let target: URL;
  try {
    target = new URL(rawUrl);
  } catch {
    return { error: "La URL guardada no es válida." };
  }

  if (target.protocol !== "http:" && target.protocol !== "https:") {
    return { error: "Solo se pueden comprobar URLs HTTP o HTTPS." };
  }

  if (target.username || target.password || target.port) {
    return {
      error: "La comprobación solo admite puertos HTTP/HTTPS estándar y URLs sin credenciales.",
    };
  }

  if (notAllowedTarget(target.hostname)) {
    return {
      error: "Solo se pueden comprobar dominios públicos, no direcciones locales o IP directas.",
    };
  }

  const startedAt = performance.now();
  let addresses: string[];
  try {
    addresses = await resolve4(target.hostname);
  } catch (error) {
    console.warn(
      "No se pudo resolver el dominio para una comprobación:",
      error instanceof Error ? error.message : "Error DNS",
    );
    return {
      result: {
        statusCode: null,
        latencyMs: Math.round(performance.now() - startedAt),
        isUp: false,
      },
    };
  }

  if (
    addresses.length === 0 ||
    addresses.some((address) => !isPublicIpv4(address))
  ) {
    return {
      error: "El dominio debe resolver únicamente a direcciones IPv4 públicas.",
    };
  }

  const pinnedAddress = addresses[0];
  const lookup: LookupFunction = (_hostname, _options, callback) => {
    if (typeof _options === "object" && _options.all) {
      callback(null, [{ address: pinnedAddress, family: 4 }]);
      return;
    }

    callback(null, pinnedAddress, 4);
  };
  const transport = target.protocol === "https:" ? httpsRequest : httpRequest;

  const statusCode = await new Promise<number | null>((resolve) => {
    let completed = false;
    const finish = (status: number | null) => {
      if (completed) {
        return;
      }
      completed = true;
      resolve(status);
    };

    const request = transport(
      {
        hostname: target.hostname,
        port: target.protocol === "https:" ? 443 : 80,
        path: `${target.pathname}${target.search}`,
        method: "HEAD",
        headers: { "User-Agent": "pulsosys-health-check/1.0" },
        lookup,
        signal: AbortSignal.timeout(5000),
      },
      (response) => {
        const status = response.statusCode ?? null;
        response.destroy();
        finish(status);
      },
    );

    request.once("error", (error) => {
      console.warn("Falló una comprobación de servicio:", error.message);
      finish(null);
    });
    request.end();
  });

  const latencyMs = Math.round(performance.now() - startedAt);
  return {
    result:
      statusCode === null
        ? { statusCode: null, latencyMs, isUp: false }
        : {
            statusCode,
            latencyMs,
            isUp: statusCode >= 200 && statusCode < 400,
          },
  };
}
