import { randomBytes } from "node:crypto";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client } from "pg";
import { createDb, type Db } from "@/lib/db/client";

export const testDatabaseUrl = process.env.TEST_DATABASE_URL;

async function runOnServer(serverUrl: string, statement: string) {
  const client = new Client({ connectionString: serverUrl });
  await client.connect();
  try {
    await client.query(statement);
  } finally {
    await client.end();
  }
}

/**
 * Creates a new, migrated database and drops only that one afterwards, so the
 * tests never touch data that already exists on the server.
 */
export async function createTestDatabase(serverUrl: string): Promise<{
  db: Db;
  url: string;
  drop: () => Promise<void>;
}> {
  const name = `test_${randomBytes(8).toString("hex")}`;
  await runOnServer(serverUrl, `CREATE DATABASE ${name}`);

  const url = new URL(serverUrl);
  url.pathname = `/${name}`;
  const db = createDb(url.href);
  const drop = async () => {
    await db.$client.end();
    await runOnServer(serverUrl, `DROP DATABASE ${name}`);
  };

  try {
    await migrate(db, { migrationsFolder: "drizzle" });
  } catch (error) {
    await drop();
    throw error;
  }
  return { db, url: url.href, drop };
}
