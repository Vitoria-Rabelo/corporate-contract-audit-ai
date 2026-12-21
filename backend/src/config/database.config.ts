import { config } from "dotenv";

export function getDatabaseUrl(): string {
  config({ path: "../.env", quiet: true });

  const required = (name: string): string => {
    const value = process.env[name];

    if (!value) {
      throw new Error(`Missing environment variable: ${name}`);
    }

    return value;
  };

  const user = encodeURIComponent(required("POSTGRES_USER"));
  const password = encodeURIComponent(required("POSTGRES_PASSWORD"));
  const database = encodeURIComponent(required("POSTGRES_DB"));
  const host = process.env.POSTGRES_HOST ?? "127.0.0.1";
  const port = process.env.POSTGRES_PORT ?? "5433";

  return `postgresql://${user}:${password}@${host}:${port}/${database}?schema=public`;
}