export interface AppConfig {
  nodeEnv: string;
  port: number;
  apiPrefix: string;
  frontendUrl: string;
  databaseUrl: string;
  auth: {
    tokenSecret: string;
    tokenTtlSeconds: number;
  };
  dchMis: {
    enabled: boolean;
    baseUrl: string;
    apiKey: string;
    timeoutMs: number;
  };
}

export function loadAppConfig(): AppConfig {
  const nodeEnv = process.env.NODE_ENV ?? 'development';
  const port = Number.parseInt(process.env.PORT ?? '3000', 10);
  const tokenTtlSeconds = Number.parseInt(
    process.env.AUTH_TOKEN_TTL_SECONDS ?? '28800',
    10,
  );
  const timeoutMs = Number.parseInt(process.env.DCH_MIS_TIMEOUT_MS ?? '5000', 10);

  return {
    nodeEnv,
    port: Number.isNaN(port) ? 3000 : port,
    apiPrefix: (process.env.API_PREFIX ?? 'api/v1').replace(/^\/+|\/+$/g, ''),
    frontendUrl: process.env.FRONTEND_URL ?? 'http://localhost:5173',
    databaseUrl: process.env.DATABASE_URL ?? '',
    auth: {
      tokenSecret: process.env.AUTH_TOKEN_SECRET ?? '',
      tokenTtlSeconds: Number.isNaN(tokenTtlSeconds) ? 28800 : tokenTtlSeconds,
    },
    dchMis: {
      enabled: process.env.DCH_MIS_ENABLED === 'true',
      baseUrl: process.env.DCH_MIS_BASE_URL ?? '',
      apiKey: process.env.DCH_MIS_API_KEY ?? '',
      timeoutMs: Number.isNaN(timeoutMs) ? 5000 : timeoutMs,
    },
  };
}
