import { workloadLineSchema } from "@/lib/schemas/workload";
import type { ModelEntry, PriceBand, PriceFact } from "./types";

// Finds mistakes a person could make when copying prices. It cannot tell
// whether a price is right; only checking the source page can.

/** "Not offered" is also a claim, so batch and cache always need a source. */
const ALWAYS_SOURCED: readonly PriceFact[] = [
  "standard",
  "batch",
  "cache",
  "context_window",
];

const DAY_MS = 24 * 60 * 60 * 1_000;

function isPositive(value: number): boolean {
  return Number.isFinite(value) && value > 0;
}

function checkBand(band: PriceBand): string[] {
  const problems: string[] = [];
  const { input, output, batch } = band;
  if (!isPositive(input) || !isPositive(output)) {
    problems.push("standard prices must be above 0");
  }
  if (batch) {
    if (!isPositive(batch.input) || !isPositive(batch.output)) {
      problems.push("batch prices must be above 0");
    }
    if (batch.input > input || batch.output > output) {
      problems.push("batch costs more than standard");
    }
  }
  for (const cache of band.cacheOptions) {
    // A free cache read is possible, so 0 is allowed.
    if (!(cache.read >= 0 && cache.read < input)) {
      problems.push("a cache read must cost less than standard input");
    }
    if (cache.write !== null && !isPositive(cache.write)) {
      problems.push("a cache write price must be above 0, or null");
    }
    if (cache.ttlMinutes !== null && !isPositive(cache.ttlMinutes)) {
      problems.push("a cache lifetime must be above 0, or null");
    }
    if (cache.storagePerHour !== null && !isPositive(cache.storagePerHour)) {
      problems.push("a cache storage price must be above 0, or null");
    }
    if (!Number.isInteger(cache.minTokens) || cache.minTokens < 0) {
      problems.push("minimum cache tokens must be a whole number");
    }
  }
  return problems;
}

function checkBandLimits(model: ModelEntry): string[] {
  const limits = model.bands.map((band) => band.upToInputTokens);
  if (limits.at(-1) !== null) return ["the last price band must have no limit"];

  let previous = 0;
  for (const limit of limits.slice(0, -1)) {
    if (limit === null || limit <= previous || limit >= model.contextWindow) {
      return ["price bands must rise and stay below the context window"];
    }
    previous = limit;
  }
  return [];
}

function isRealDate(value: string): boolean {
  const date = new Date(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

function checkSources(model: ModelEntry, now: Date): string[] {
  const problems: string[] = [];
  for (const { url, checkedAt } of model.priceSources) {
    if (!URL.canParse(url) || new URL(url).protocol !== "https:") {
      problems.push(`source is not an https URL: ${url}`);
    }
    if (!isRealDate(checkedAt)) {
      problems.push(`source date is not a real YYYY-MM-DD date: ${checkedAt}`);
    } else if (Date.parse(checkedAt) > now.getTime() + DAY_MS) {
      // One day of slack, because India is ahead of the UTC clock used in CI.
      problems.push(`source date is in the future: ${checkedAt}`);
    }
  }

  const covered = new Set(model.priceSources.flatMap((source) => source.covers));
  const needed = [...ALWAYS_SOURCED];
  if (model.bands.length > 1) needed.push("long_context");
  for (const fact of needed) {
    if (!covered.has(fact)) problems.push(`no source covers ${fact}`);
  }
  return problems;
}

/** Returns one message per problem, or an empty list. */
export function findCatalogProblems(
  models: readonly ModelEntry[],
  now: Date,
): string[] {
  const seen = new Set<string>();
  return models.flatMap((model) => {
    const problems = [
      ...model.bands.flatMap(checkBand),
      ...checkBandLimits(model),
      ...checkSources(model, now),
    ];
    if (seen.has(model.id)) problems.push("id is used twice");
    seen.add(model.id);
    if (!workloadLineSchema.shape.modelId.safeParse(model.id).success) {
      problems.push("id would be rejected by the workload form");
    }
    if (!Number.isInteger(model.contextWindow) || model.contextWindow <= 0) {
      problems.push("context window must be a whole number above 0");
    }
    if (JSON.stringify(model).includes("TODO_VERIFY")) {
      problems.push("still contains TODO_VERIFY");
    }
    return problems.map((problem) => `${model.id}: ${problem}`);
  });
}
