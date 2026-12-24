import "server-only";
import { attachDatabasePool } from "@vercel/functions";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { getDatabaseEnv } from "@/lib/env";
import * as schema from "./schema";

export function createDb(connectionString: string) {
  const pool = new Pool({
    connectionString,
    max: 5,
    connectionTimeoutMillis: 5_000,
    idleTimeoutMillis: 5_000,
  });
  // Without a listener, losing an idle connection would crash the process.
  // The pool replaces the connection itself. The error is not logged in full
  // because it can include connection details.
  pool.on("error", () => console.error("An idle database connection was lost"));
  return drizzle({ client: pool, schema });
}

export type Db = ReturnType<typeof createDb>;

let db: Db | undefined;

/** Connects on first use, so pages without a database still work without one. */
export function getDb(): Db {
  if (!db) {
    db = createDb(getDatabaseEnv().url);
    // Closes idle connections before Vercel suspends the function.
    attachDatabasePool(db.$client);
  }
  return db;
}
