import { requiredEnv } from './env.config';

export function getDatabaseUrl(): string {
  const databaseUrl = process.env.DATABASE_URL?.trim();

  if (databaseUrl) {
    return databaseUrl;
  }

  const user = encodeURIComponent(requiredEnv('POSTGRES_USER'));
  const password = encodeURIComponent(requiredEnv('POSTGRES_PASSWORD'));
  const database = encodeURIComponent(requiredEnv('POSTGRES_DB'));
  const host = process.env.POSTGRES_HOST ?? '127.0.0.1';
  const port = process.env.POSTGRES_PORT ?? '5433';

  return `postgresql://${user}:${password}@${host}:${port}/${database}?schema=public`;
}
