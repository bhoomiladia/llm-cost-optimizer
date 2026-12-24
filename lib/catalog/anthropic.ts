import type { CacheOption, ModelEntry, PriceSource } from "./types";

// Standard prices on Anthropic's own API with global routing. US-only routing,
// fast mode and other cloud platforms cost more and are not covered.

const CHECKED_AT = "2026-12-24";

const priceSources: readonly [PriceSource, ...PriceSource[]] = [
  {
    url: "https://platform.claude.com/docs/en/about-claude/pricing",
    checkedAt: CHECKED_AT,
    covers: ["standard", "batch", "cache", "long_context"],
  },
  {
    // Minimum cacheable length and cache lifetimes.
    url: "https://platform.claude.com/docs/en/build-with-claude/prompt-caching",
    checkedAt: CHECKED_AT,
    covers: ["cache"],
  },
  {
    url: "https://platform.claude.com/docs/en/models/overview",
    checkedAt: CHECKED_AT,
    covers: ["context_window"],
  },
  {
    // Thinking is billed as output tokens.
    url: "https://platform.claude.com/docs/en/build-with-claude/thinking",
    checkedAt: CHECKED_AT,
    covers: ["reasoning_tokens"],
  },
];

/**
 * Anthropic calls one of its modes "automatic caching", but the user still has
 * to add cache_control to the request, so both lifetimes are explicit here.
 */
function cacheOptions(prices: {
  read: number;
  write5Minutes: number;
  write1Hour: number;
}): readonly CacheOption[] {
  const shared = {
    mode: "explicit",
    minTokens: 512,
    read: prices.read,
    storagePerHour: null,
  } as const;
  return [
    { ...shared, ttlMinutes: 5, write: prices.write5Minutes },
    { ...shared, ttlMinutes: 60, write: prices.write1Hour },
  ];
}

const shared = {
  provider: "Anthropic",
  developer: "Anthropic",
  openWeight: false,
  contextWindow: 1_000_000,
  priceSources,
} as const;

export const anthropicModels: readonly ModelEntry[] = [
  {
    ...shared,
    id: "anthropic/claude-fable-5-2",
    displayName: "Claude Fable 5.2",
    size: "flagship",
    bands: [
      {
        upToInputTokens: null,
        input: 8,
        output: 40,
        batch: { input: 4, output: 20 },
        cacheOptions: cacheOptions({
          read: 0.2,
          write5Minutes: 10,
          write1Hour: 16,
        }),
      },
    ],
  },
  {
    ...shared,
    id: "anthropic/claude-opus-5-6",
    displayName: "Claude Opus 5.6",
    size: "flagship",
    bands: [
      {
        upToInputTokens: null,
        input: 4,
        output: 20,
        batch: { input: 2, output: 10 },
        cacheOptions: cacheOptions({
          read: 0.2,
          write5Minutes: 5,
          write1Hour: 8,
        }),
      },
    ],
  },
  {
    ...shared,
    id: "anthropic/claude-sonnet-5-6",
    displayName: "Claude Sonnet 5.6",
    size: "mid",
    bands: [
      {
        upToInputTokens: null,
        input: 2,
        output: 10,
        batch: { input: 1, output: 5 },
        cacheOptions: cacheOptions({
          read: 0.1,
          write5Minutes: 2.5,
          write1Hour: 4,
        }),
      },
    ],
  },
  {
    ...shared,
    id: "anthropic/claude-haiku-5-5",
    displayName: "Claude Haiku 5.5",
    size: "small",
    // A longer prompt pays the higher prices for the whole request.
    bands: [
      {
        upToInputTokens: 100_000,
        input: 0.1,
        output: 0.5,
        batch: { input: 0.05, output: 0.25 },
        cacheOptions: cacheOptions({
          read: 0.01,
          write5Minutes: 0.125,
          write1Hour: 0.2,
        }),
      },
      {
        upToInputTokens: null,
        input: 0.5,
        output: 2.5,
        batch: { input: 0.25, output: 1.25 },
        cacheOptions: cacheOptions({
          read: 0.05,
          write5Minutes: 0.625,
          write1Hour: 1,
        }),
      },
    ],
  },
];
