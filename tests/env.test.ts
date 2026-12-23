import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  EnvError,
  getAppUrl,
  getDatabaseEnv,
  getEmailEnv,
  getIntakeEnv,
  getSecurityEnv,
} from "@/lib/env";

const intake = {
  AI_INTAKE_ENABLED: "true",
  INTAKE_API_KEY: "test-key",
  INTAKE_MODEL: "test-model",
};

describe("daily LLM cap", () => {
  it.each([
    ["5", 5],
    ["0.5", 0.5],
    ["", 3],
    [undefined, 3],
  ])("accepts %j as %d", (LLM_DAILY_CAP_USD, dailyCapUsd) => {
    expect(getIntakeEnv({ ...intake, LLM_DAILY_CAP_USD })).toMatchObject({
      dailyCapUsd,
    });
  });

  it.each(["5.01", "50", "0", "-1", "abc", "Infinity", "NaN"])(
    "rejects %j",
    (LLM_DAILY_CAP_USD) => {
      expect(() => getIntakeEnv({ ...intake, LLM_DAILY_CAP_USD })).toThrow(
        "LLM_DAILY_CAP_USD must be a number above 0 and at most 5",
      );
    },
  );
});

describe("AI intake switch", () => {
  it.each([undefined, "", "false"])("is off for %j", (AI_INTAKE_ENABLED) => {
    expect(getIntakeEnv({ AI_INTAKE_ENABLED })).toEqual({ enabled: false });
  });

  it("rejects an unclear value instead of guessing", () => {
    expect(() => getIntakeEnv({ AI_INTAKE_ENABLED: "yes" })).toThrow(EnvError);
  });

  it("lists every missing value when switched on", () => {
    expect(() => getIntakeEnv({ AI_INTAKE_ENABLED: "true" })).toThrow(
      "INTAKE_API_KEY is required; INTAKE_MODEL is required",
    );
  });
});

describe("other services", () => {
  it("reads valid values", () => {
    expect(getAppUrl({ NEXT_PUBLIC_APP_URL: "https://example.com/" })).toBe(
      "https://example.com",
    );
    expect(getDatabaseEnv({ DATABASE_URL: "postgresql://localhost/app" })).toEqual(
      { url: "postgresql://localhost/app" },
    );
    expect(getSecurityEnv({ HASH_SECRET: "x".repeat(32) })).toEqual({
      hashSecret: "x".repeat(32),
    });
    expect(
      getEmailEnv({ RESEND_API_KEY: "key", EMAIL_FROM: "App <a@example.com>" }),
    ).toEqual({ apiKey: "key", from: "App <a@example.com>" });
  });

  it.each([
    ["app URL", () => getAppUrl({ NEXT_PUBLIC_APP_URL: "javascript:alert(1)" })],
    ["database URL", () => getDatabaseEnv({ DATABASE_URL: "mysql://x" })],
    ["short secret", () => getSecurityEnv({ HASH_SECRET: "x".repeat(31) })],
    ["sender", () => getEmailEnv({ RESEND_API_KEY: "k", EMAIL_FROM: "App" })],
  ])("rejects an invalid %s", (_name, read) => {
    expect(read).toThrow(EnvError);
  });

  it("never puts a value in the error message", () => {
    const secret = "super-secret-value";
    for (const read of [
      () => getAppUrl({ NEXT_PUBLIC_APP_URL: secret }),
      () => getDatabaseEnv({ DATABASE_URL: secret }),
      () => getSecurityEnv({ HASH_SECRET: secret }),
      () => getEmailEnv({ RESEND_API_KEY: "k", EMAIL_FROM: secret }),
      () => getIntakeEnv({ AI_INTAKE_ENABLED: secret }),
      () => getIntakeEnv({ ...intake, LLM_DAILY_CAP_USD: secret }),
    ]) {
      expect(read).toThrow(
        expect.objectContaining({
          name: "EnvError",
          message: expect.not.stringContaining(secret),
        }),
      );
    }
  });
});

it(".env.example contains no values", () => {
  const lines = readFileSync(".env.example", "utf8")
    .split("\n")
    .filter((line) => line && !line.startsWith("#"));
  expect(lines.length).toBeGreaterThan(0);
  for (const line of lines) expect(line).toMatch(/^[A-Z_]+=$/);
});
