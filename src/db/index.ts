import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { env } from "@/env";
import * as schema from "./schema";

// Reuse one pool across hot reloads in development so connections do not leak.
const globalForDb = globalThis as typeof globalThis & { pgPool?: Pool };

export const pool = globalForDb.pgPool ?? new Pool({ connectionString: env.DATABASE_URL, max: 5 });

if (process.env.NODE_ENV !== "production") {
  globalForDb.pgPool = pool;
}

export const db = drizzle(pool, { schema });
