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
pnpm test
pnpm build
```
