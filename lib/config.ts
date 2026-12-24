// Shared by server and client code, so nothing secret belongs here.

export const APP_NAME = "LLM Cost Optimizer";
export const APP_DESCRIPTION =
  "See what your LLM workload costs today, what it could cost, and why.";

/** Total monthly savings, in USD, that decide the report status. */
export const REPORT_THRESHOLDS = {
  efficientBelowUsd: 50,
  highAboveUsd: 1_000,
} as const;

/** A model change must beat the best plan on the current model by both. */
export const MIGRATION_THRESHOLD = {
  minShareOfLineCost: 0.1,
  minMonthlyUsd: 10,
} as const;

/** From the brief. Shown separately, never in the headline savings. */
export const METERLINE_DISCOUNT = 0.2;

export const WORKLOAD_LIMITS = {
  maxLines: 10,
  maxRequestsPerMonth: 1_000_000_000,
  maxTokensPerRequest: 10_000_000,
} as const;

export const INTAKE_LIMITS = {
  minCharacters: 20,
  maxCharacters: 2_000,
  firstAttemptTimeoutMs: 9_000,
  retryTimeoutMs: 5_000,
  totalDeadlineMs: 15_000,
} as const;

export const LLM_DAILY_CAP = {
  defaultUsd: 3,
  maxUsd: 5,
} as const;

export const RATE_LIMITS = {
  intakePerIp: { perHour: 5, perDay: 15 },
  reportsPerIp: { perHour: 30 },
  leadsPerIp: { perHour: 5 },
  reportEmails: { perRecipientPerDay: 3, overallPerDay: 90 },
} as const;
