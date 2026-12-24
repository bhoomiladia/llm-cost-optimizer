# LLM Cost Optimizer

Work in progress. Describe an LLM workload and see what it costs today, what it
could cost, and why.

## Run locally

Requires Node 24 (see `.nvmrc`) and pnpm.

```bash
pnpm install
pnpm dev
```

Then open http://localhost:3000.

No environment variables are needed yet. They are listed in `.env.example`; to
set them, copy that file to `.env.local`, which Git ignores.

## Checks

```bash
pnpm lint
pnpm typecheck
pnpm check:catalog
pnpm test
pnpm build
```

`pnpm test` skips the database tests unless `TEST_DATABASE_URL` points to a
Postgres server. They create and drop their own temporary database. With Docker:

```bash
docker run --rm -d --name optimizer-test-db -e POSTGRES_PASSWORD=postgres -p 5432:5432 postgres:18
```

```bash
TEST_DATABASE_URL=postgres://postgres:postgres@localhost:5432/postgres pnpm test
```

## Prices

Prices live in `lib/catalog`. After changing one, update its `checkedAt` date
and regenerate `PRICING_SOURCES.md`:

```bash
pnpm docs:pricing
```

## Database

After changing `lib/db/schema.ts`, create a migration and commit it:

```bash
pnpm db:generate
```

Apply migrations to the database in `.env.local`:

```bash
pnpm db:migrate
```

To use another database, pass a file that contains its `DATABASE_URL`. Use a
direct connection string for migrations, not a pooled one.
