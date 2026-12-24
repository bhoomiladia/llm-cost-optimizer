import { z } from "zod";
import { WORKLOAD_LIMITS } from "@/lib/config";

// The TypeScript types come from these schemas, so the form, the API and the
// engine cannot disagree about what a valid workload is.

export const taskTypeSchema = z.enum([
  "chat",
  "classification_extraction",
  "summarisation",
  "code_generation",
  "rag_qa",
  "agentic_multi_step",
]);
export type TaskType = z.infer<typeof taskTypeSchema>;

export const qualitySchema = z.enum([
  "must_stay_frontier",
  "good_enough",
  "cheapest_that_works",
]);
export type Quality = z.infer<typeof qualitySchema>;

/** Where a field's value came from. Shown as a badge in the editor. */
export const fieldSourceSchema = z.enum([
  "stated",
  "inferred",
  "default",
  "user_edited",
]);
export type FieldSource = z.infer<typeof fieldSourceSchema>;

const tokenCount = z.int().min(1).max(WORKLOAD_LIMITS.maxTokensPerRequest);
const share = z.number().min(0).max(1);

export const workloadLineSchema = z.strictObject({
  // A UUID, not free text: reports are public, so a name must not fit here.
  id: z.uuid(),
  // Only the format is checked here. The server must also look it up in the
  // catalog before using or storing it.
  modelId: z
    .string()
    .max(100)
    .regex(/^[a-z0-9]+([./-][a-z0-9]+)*$/),
  requestsPerMonth: z.int().min(1).max(WORKLOAD_LIMITS.maxRequestsPerMonth),
  /** Average per request, including the repeated prefix. */
  inputTokens: tokenCount,
  /** Average per request. */
  outputTokens: tokenCount,
  taskType: taskTypeSchema,
  quality: qualitySchema,
  /** Share of input tokens that repeat between requests. */
  repeatedPrefixShare: share,
  /** Share of requests that can wait up to 24 hours. */
  batchableShare: share,
  alreadyCaching: z.boolean(),
  alreadyBatching: z.boolean(),
});
export type WorkloadLine = z.infer<typeof workloadLineSchema>;

export const workloadSchema = z.strictObject({
  schemaVersion: z.literal(1),
  lines: z
    .array(workloadLineSchema)
    .min(1)
    .max(WORKLOAD_LIMITS.maxLines)
    .refine((lines) => new Set(lines.map((line) => line.id)).size === lines.length, {
      error: "Each line needs its own id",
    }),
});
export type Workload = z.infer<typeof workloadSchema>;
