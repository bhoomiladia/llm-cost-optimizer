// Applies the migrations in ./drizzle that a database does not have yet.
//
//   pnpm db:migrate                 uses DATABASE_URL, or .env.local if not set
//   pnpm db:migrate <env file>      uses DATABASE_URL from that file only
//
// Use a direct connection string here, not a pooled one.
import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client } from "pg";

function readUrl(file: string): string | undefined {
  return parseEnv(readFileSync(file, "utf8")).DATABASE_URL;
}

function findUrl(): string {
  const file = process.argv[2];
  // A named file always wins, so a leftover variable cannot redirect it.
  const url = file
    ? readUrl(file)
    : process.env.DATABASE_URL ||
      (existsSync(".env.local") ? readUrl(".env.local") : undefined);
  if (!url) throw new Error(`DATABASE_URL is not set${file ? ` in ${file}` : ""}`);
  return url;
}

const client = new Client({
  connectionString: findUrl(),
  connectionTimeoutMillis: 10_000,
});
console.log(`Migrating "${client.database}" on ${client.host}`);
await client.connect();
try {
  await migrate(drizzle({ client }), { migrationsFolder: "drizzle" });
  console.log("Database is up to date");
} finally {
  await client.end();
}
