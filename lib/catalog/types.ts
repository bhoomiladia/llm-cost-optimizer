import type { TaskType } from "@/lib/schemas/workload";

/** 0 unsuitable, 1 capable, 2 strong, 3 frontier. */
export type Tier = 0 | 1 | 2 | 3;

/** One way to cache a prompt prefix. Prices are in USD per 1M tokens. */
export interface CacheOption {
  /**
   * "automatic" happens without the user changing anything, so it belongs in
   * their current cost and must never be presented as a new saving.
   * "explicit" must be switched on by the user.
   */
  mode: "automatic" | "explicit";
  minTokens: number;
  /** null means the provider publishes no lifetime. */
  ttlMinutes: number | null;
  read: number;
  /** null means writes cost the same as standard input. */
  write: number | null;
  /** USD per 1M tokens per hour. null means storage is free. */
  storagePerHour: number | null;
}

/** Prices that apply up to an input size. In USD per 1M tokens. */
export interface PriceBand {
  /** Includes this exact size. null means no upper limit. */
  upToInputTokens: number | null;
  input: number;
  output: number;
  /** null means batch is not offered. */
  batch: { input: number; output: number } | null;
  /** Empty means caching is not offered. */
  cacheOptions: readonly CacheOption[];
}

export type PriceFact =
  | "standard"
  | "batch"
  | "cache"
  | "long_context"
  | "context_window"
  | "reasoning_tokens";

export interface PriceSource {
  url: string;
  /** YYYY-MM-DD */
  checkedAt: string;
  covers: readonly PriceFact[];
}

export interface ModelEntry {
  id: string;
  /** Who bills the user. */
  provider: string;
  /** Who made the model. Differs from the provider for hosted open models. */
  developer: string;
  displayName: string;
  size: "flagship" | "mid" | "small";
  openWeight: boolean;
  contextWindow: number;
  /** Ordered from the smallest limit to the largest. */
  bands: readonly [PriceBand, ...PriceBand[]];
  priceSources: readonly [PriceSource, ...PriceSource[]];
}

export interface TierEntry {
  modelId: string;
  taskType: TaskType;
  tier: Tier;
  rationale: string;
  sources: readonly { title: string; url: string; checkedAt: string }[];
  usedJudgement: boolean;
}
