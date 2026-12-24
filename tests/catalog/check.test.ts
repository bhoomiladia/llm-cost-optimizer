import { describe, expect, it } from "vitest";
import { models } from "@/lib/catalog";
import { findCatalogProblems } from "@/lib/catalog/check";
import type {
  CacheOption,
  ModelEntry,
  PriceBand,
  PriceSource,
} from "@/lib/catalog/types";

const NOW = new Date("2026-06-15T12:00:00Z");

// Fictional prices, so these tests do not change when real ones do.
const cache: CacheOption = {
  mode: "explicit",
  minTokens: 1_024,
  ttlMinutes: 5,
  read: 0.5,
  write: 6.25,
  storagePerHour: null,
};
const band: PriceBand = {
  upToInputTokens: null,
  input: 5,
  output: 25,
  batch: { input: 2.5, output: 12.5 },
  cacheOptions: [cache],
};
const source: PriceSource = {
  url: "https://example.com/pricing",
  checkedAt: "2026-06-15",
  covers: ["standard", "batch", "cache", "context_window"],
};
const model: ModelEntry = {
  id: "example/big",
  provider: "Example",
  developer: "Example",
  displayName: "Big",
  size: "flagship",
  openWeight: false,
  contextWindow: 200_000,
  bands: [band],
  priceSources: [source],
};

const problemsWith = (changes: Partial<ModelEntry>) =>
  findCatalogProblems([{ ...model, ...changes }], NOW);

it("the real catalog has no problems", () => {
  expect(models.length).toBeGreaterThan(0);
  expect(findCatalogProblems(models, new Date())).toEqual([]);
});

describe("catalog check", () => {
  it("accepts a valid model, with or without batch and caching", () => {
    expect(problemsWith({})).toEqual([]);
    expect(
      problemsWith({ bands: [{ ...band, batch: null, cacheOptions: [] }] }),
    ).toEqual([]);
  });

  it("allows a source dated tomorrow, for time zones ahead of UTC", () => {
    const priceSources = [{ ...source, checkedAt: "2026-06-16" }] as const;
    expect(problemsWith({ priceSources })).toEqual([]);
  });

  const limited = (upToInputTokens: number): PriceBand => ({
    ...band,
    upToInputTokens,
  });

  it.each<[string, Partial<ModelEntry>, string]>([
    ["a zero price", { bands: [{ ...band, output: 0 }] }, "standard prices must be above 0"],
    ["a price that is not a number", { bands: [{ ...band, input: Number.NaN }] }, "standard prices must be above 0"],
    ["batch above standard", { bands: [{ ...band, batch: { input: 6, output: 1 } }] }, "batch costs more than standard"],
    ["swapped cache prices", { bands: [{ ...band, cacheOptions: [{ ...cache, read: 6.25, write: 0.5 }] }] }, "a cache read must cost less than standard input"],
    ["a limited last band", { bands: [limited(1_000)] }, "the last price band must have no limit"],
    ["bands in the wrong order", { bands: [limited(2_000), limited(1_000), band] }, "price bands must rise"],
    ["a band above the context window", { bands: [limited(300_000), band] }, "price bands must rise"],
    ["two bands without a long-context source", { bands: [limited(1_000), band] }, "no source covers long_context"],
    ["a missing batch source", { priceSources: [{ ...source, covers: ["standard", "cache", "context_window"] }] }, "no source covers batch"],
    ["an http source", { priceSources: [{ ...source, url: "http://example.com" }] }, "source is not an https URL"],
    ["an impossible date", { priceSources: [{ ...source, checkedAt: "2026-02-30" }] }, "source date is not a real"],
    ["a future date", { priceSources: [{ ...source, checkedAt: "2026-06-17" }] }, "source date is in the future"],
    ["an id the form rejects", { id: "Example Big" }, "id would be rejected"],
    ["an unfinished entry", { displayName: "TODO_VERIFY" }, "still contains TODO_VERIFY"],
  ])("reports %s", (_name, changes, message) => {
    expect(problemsWith(changes)).toContainEqual(
      expect.stringContaining(message),
    );
  });

  it("reports a repeated id", () => {
    expect(findCatalogProblems([model, model], NOW)).toEqual([
      "example/big: id is used twice",
    ]);
  });
});
