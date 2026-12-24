import { sql, type SQL } from "drizzle-orm";
import {
  type AnyPgColumn,
  bigint,
  check,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import type { Workload } from "../schemas/workload";

// After changing this file, run `pnpm db:generate` and commit the new migration.

export const REPORT_STATUSES = ["efficient", "standard", "high"] as const;
export const INTAKE_METHODS = ["ai", "manual"] as const;
export const SPEND_BANDS = [
  "under_100",
  "100_1k",
  "1k_10k",
  "10k_50k",
  "over_50k",
] as const;
export const LEAD_INTENTS = ["save_report", "book_call", "price_alert"] as const;
export const EMAIL_STATUSES = ["pending", "sent", "failed"] as const;
export const LLM_CALL_STATUSES = [
  "reserved",
  "ok",
  "invalid",
  "timeout",
  "error",
] as const;

/** Only for the constant lists above. sql.raw does not escape its input. */
function isOneOf(column: AnyPgColumn, values: readonly string[]): SQL {
  const list = values.map((value) => `'${value}'`).join(", ");
  return sql`${column} IN (${sql.raw(list)})`;
}

const utcTimestamp = (name: string) => timestamp(name, { withTimezone: true });
const usd = (name: string) => numeric(name, { precision: 20, scale: 4 });
const microUsd = (name: string) => bigint(name, { mode: "number" });

/** Public. Never add contact details or the user's raw description here. */
export const reports = pgTable(
  "reports",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    workload: jsonb("workload").$type<Workload>().notNull(),
    /** A snapshot, so an old report does not change when prices do. */
    result: jsonb("result").notNull(),
    currentMonthlyUsd: usd("current_monthly_usd").notNull(),
    optimizedMonthlyUsd: usd("optimized_monthly_usd").notNull(),
    savingsMonthlyUsd: usd("savings_monthly_usd").notNull(),
    status: text("status", { enum: REPORT_STATUSES }).notNull(),
    intakeMethod: text("intake_method", { enum: INTAKE_METHODS }).notNull(),
    engineVersion: text("engine_version").notNull(),
    catalogVersion: text("catalog_version").notNull(),
    referrerSlug: text("referrer_slug"),
    createdAt: utcTimestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    check("reports_status_check", isOneOf(table.status, REPORT_STATUSES)),
    check(
      "reports_intake_method_check",
      isOneOf(table.intakeMethod, INTAKE_METHODS),
    ),
  ],
);

/** Private. The only table with contact details; public pages never read it. */
export const leads = pgTable(
  "leads",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    reportId: uuid("report_id")
      .notNull()
      .references(() => reports.id, { onDelete: "cascade" }),
    /** Trimmed and lower-cased before saving. */
    email: text("email").notNull(),
    companyName: text("company_name"),
    role: text("role"),
    monthlySpendBand: text("monthly_spend_band", { enum: SPEND_BANDS }),
    intent: text("intent", { enum: LEAD_INTENTS }).notNull(),
    emailStatus: text("email_status", { enum: EMAIL_STATUSES })
      .notNull()
      .default("pending"),
    /** Used for the resend limit. updated_at also changes on other edits. */
    emailSentAt: utcTimestamp("email_sent_at"),
    createdAt: utcTimestamp("created_at").notNull().defaultNow(),
    updatedAt: utcTimestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [
    unique("leads_report_email_intent_unique").on(
      table.reportId,
      table.email,
      table.intent,
    ),
    index("leads_email_idx").on(table.email),
    check(
      "leads_monthly_spend_band_check",
      isOneOf(table.monthlySpendBand, SPEND_BANDS),
    ),
    check("leads_intent_check", isOneOf(table.intent, LEAD_INTENTS)),
    check(
      "leads_email_status_check",
      isOneOf(table.emailStatus, EMAIL_STATUSES),
    ),
  ],
);

export const rateLimits = pgTable(
  "rate_limits",
  {
    /** For example intake:hour */
    bucket: text("bucket").notNull(),
    /** HMAC of an IP or email address, never the address itself. */
    subjectHash: text("subject_hash").notNull(),
    windowStart: utcTimestamp("window_start").notNull(),
    count: integer("count").notNull(),
  },
  (table) => [
    primaryKey({
      columns: [table.bucket, table.subjectHash, table.windowStart],
    }),
    index("rate_limits_window_idx").on(table.windowStart),
  ],
);

/** One row per UTC day. Updated atomically before each LLM call. */
export const llmBudgetDays = pgTable(
  "llm_budget_days",
  {
    day: date("day").primaryKey(),
    committedMicroUsd: microUsd("committed_micro_usd").notNull().default(0),
  },
  (table) => [
    check(
      "llm_budget_days_committed_check",
      sql`${table.committedMicroUsd} >= 0`,
    ),
  ],
);

export const llmCalls = pgTable(
  "llm_calls",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    day: date("day").notNull(),
    model: text("model").notNull(),
    promptVersion: text("prompt_version").notNull(),
    reservedMicroUsd: microUsd("reserved_micro_usd").notNull(),
    actualMicroUsd: microUsd("actual_micro_usd"),
    inputTokens: integer("input_tokens"),
    outputTokens: integer("output_tokens"),
    latencyMs: integer("latency_ms"),
    status: text("status", { enum: LLM_CALL_STATUSES }).notNull(),
    createdAt: utcTimestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    check("llm_calls_status_check", isOneOf(table.status, LLM_CALL_STATUSES)),
  ],
);

export const events = pgTable(
  "events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    reportId: uuid("report_id").references(() => reports.id, {
      onDelete: "cascade",
    }),
    createdAt: utcTimestamp("created_at").notNull().defaultNow(),
  },
  (table) => [index("events_name_time_idx").on(table.name, table.createdAt)],
);
