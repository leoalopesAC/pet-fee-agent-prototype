import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

/**
 * On Cloud Run we connect through the Cloud SQL unix socket (DB_SOCKET=/cloudsql/<instance>).
 * Locally we go through the Cloud SQL Auth Proxy on localhost:5433. Same database either way.
 */
function poolConfig() {
  const base = { user: process.env.DB_USER ?? "app", password: process.env.DB_PASSWORD, database: process.env.DB_NAME ?? "petfee", max: 5 };
  if (process.env.DB_SOCKET) return { ...base, host: process.env.DB_SOCKET };
  return { ...base, host: process.env.DB_HOST ?? "127.0.0.1", port: Number(process.env.DB_PORT ?? 5433) };
}

const g = globalThis as unknown as { __pool?: Pool };
export const pool = g.__pool ?? (g.__pool = new Pool(poolConfig()));
export const db = drizzle(pool, { schema });
export { schema };
