import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";

const eslint = new ESLint();

async function boundaryErrors(code: string, filePath: string) {
  const results = await eslint.lintText(code, { filePath });
  return results
    .flatMap((result) => result.messages)
    .filter((message) => message.message.includes("lib/engine must stay pure"));
}

describe("lib/engine import boundary", () => {
  it.each([
    'import { useState } from "react";',
    'import { headers } from "next/headers";',
    'import { Pool } from "pg";',
    'import { eq } from "drizzle-orm";',
    'import { z } from "zod";',
    'import { readFileSync } from "node:fs";',
    'import { db } from "@/lib/db/client";',
    'import { prompt } from "@/lib/intake/prompt";',
    'import { db } from "../db/client";',
    'import { db } from "./../db/client";',
    'import { db } from "@/lib/engine/../db/client";',
    'import { x } from "@/lib/engine-helpers";',
    'export { db } from "@/lib/db/client";',
    'export const load = () => import("react");',
  ])("rejects %s", async (code) => {
    expect(await boundaryErrors(code, "lib/engine/example.ts")).toHaveLength(1);
  });

  it.each([
    'import { cost } from "./cost";',
    'import { cost } from "@/lib/engine/cost";',
    'import { models } from "@/lib/catalog/models";',
    'import type { Workload } from "@/lib/schemas/workload";',
  ])("allows %s", async (code) => {
    expect(await boundaryErrors(code, "lib/engine/example.ts")).toEqual([]);
  });

  it("does not restrict files outside the engine", async () => {
    const code = 'import { useState } from "react";';
    expect(await boundaryErrors(code, "components/example.tsx")).toEqual([]);
  });
});
