import "server-only";
import { z } from "zod";
import { LLM_DAILY_CAP } from "@/lib/config";

// Each service checks its own variables when it is first used, not at startup.
// CI can then build without secrets, and a missing email key cannot break the
// calculator.

type EnvSource = Readonly<Record<string, string | undefined>>;

export class EnvError extends Error {
  override name = "EnvError";
}

const required = z.string({ error: "is required" });

const appSchema = z.object({
  NEXT_PUBLIC_APP_URL: required.pipe(
    z.url({ protocol: /^https?$/, error: "must be an http(s) URL" }),
  ),
});

const databaseSchema = z.object({
  DATABASE_URL: required.regex(/^postgres(ql)?:\/\//, {
    error: "must start with postgres:// or postgresql://",
  }),
});

const securitySchema = z.object({
  HASH_SECRET: required.min(32, { error: "must be at least 32 characters" }),
});

const emailSchema = z.object({
  RESEND_API_KEY: required,
  EMAIL_FROM: required.includes("@", {
    error: "must contain an email address",
  }),
});

const intakeSwitchSchema = z.object({
  AI_INTAKE_ENABLED: z
    .enum(["true", "false"], { error: 'must be "true" or "false"' })
    .default("false"),
});

const capError = `must be a number above 0 and at most ${LLM_DAILY_CAP.maxUsd}`;

const intakeSchema = z.object({
  INTAKE_API_KEY: required,
  INTAKE_MODEL: required,
  LLM_DAILY_CAP_USD: z.coerce
    .number({ error: capError })
    .positive({ error: capError })
    .max(LLM_DAILY_CAP.maxUsd, { error: capError })
    .default(LLM_DAILY_CAP.defaultUsd),
});

function parseEnv<Schema extends z.ZodType>(
  schema: Schema,
  source: EnvSource,
): z.output<Schema> {
  // A copied .env.example leaves values blank. Treat blank as not set.
  const present = Object.fromEntries(
    Object.entries(source)
      .map(([name, value]) => [name, value?.trim()])
      .filter(([, value]) => value),
  );
  const result = schema.safeParse(present);
  if (result.success) return result.data;

  // Name the variables but never print their values, because they are secrets.
  const problems = result.error.issues.map(
    (issue) => `${issue.path.join(".")} ${issue.message}`,
  );
  throw new EnvError(`Invalid environment: ${problems.join("; ")}`);
}

/** The site's origin, without a trailing slash. */
export function getAppUrl(source: EnvSource = process.env): string {
  return new URL(parseEnv(appSchema, source).NEXT_PUBLIC_APP_URL).origin;
}

export function getDatabaseEnv(source: EnvSource = process.env) {
  return { url: parseEnv(databaseSchema, source).DATABASE_URL };
}

export function getSecurityEnv(source: EnvSource = process.env) {
  return { hashSecret: parseEnv(securitySchema, source).HASH_SECRET };
}

export function getEmailEnv(source: EnvSource = process.env) {
  const env = parseEnv(emailSchema, source);
  return { apiKey: env.RESEND_API_KEY, from: env.EMAIL_FROM };
}

export type IntakeEnv =
  | { enabled: false }
  | { enabled: true; apiKey: string; model: string; dailyCapUsd: number };

/** AI intake is off unless switched on, and needs no other values when off. */
export function getIntakeEnv(source: EnvSource = process.env): IntakeEnv {
  if (parseEnv(intakeSwitchSchema, source).AI_INTAKE_ENABLED === "false") {
    return { enabled: false };
  }
  const env = parseEnv(intakeSchema, source);
  return {
    enabled: true,
    apiKey: env.INTAKE_API_KEY,
    model: env.INTAKE_MODEL,
    dailyCapUsd: env.LLM_DAILY_CAP_USD,
  };
}
