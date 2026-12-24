import type { CacheOption, ModelEntry, PriceBand, PriceFact } from "./types";

// Builds PRICING_SOURCES.md, so the document cannot disagree with the catalog.

const dollars = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 6,
});
const whole = new Intl.NumberFormat("en-US");

function citation(model: ModelEntry, facts: readonly PriceFact[]): string {
  const sources = model.priceSources.filter((source) =>
    source.covers.some((fact) => facts.includes(fact)),
  );
  return sources
    .map(({ url, checkedAt }) => `${url} — checked ${checkedAt}`)
    .join("; ");
}

function bandName(bands: readonly PriceBand[], index: number): string {
  if (bands.length === 1) return "";
  const limit = bands[index]?.upToInputTokens ?? null;
  if (limit !== null) return ` (up to ${whole.format(limit)} input tokens)`;
  const previous = bands[index - 1]?.upToInputTokens ?? 0;
  return ` (over ${whole.format(previous)} input tokens)`;
}

function lifetime(minutes: number | null): string {
  if (minutes === null) return "lifetime not published";
  const [amount, unit] =
    minutes % 60 === 0 ? [minutes / 60, "hour"] : [minutes, "minute"];
  return `${amount} ${unit}${amount === 1 ? "" : "s"}`;
}

function cachingLine(cache: CacheOption, standardInput: number): string {
  const details = [
    lifetime(cache.ttlMinutes),
    cache.mode === "automatic" ? "on by default" : "opt-in",
    `from ${whole.format(cache.minTokens)} tokens`,
  ].join(", ");
  const write = dollars.format(cache.write ?? standardInput);
  const storage =
    cache.storagePerHour === null
      ? ""
      : ` + ${dollars.format(cache.storagePerHour)} storage per 1M tokens per hour`;
  return `Prompt caching (${details}): write ${write} / read ${dollars.format(cache.read)} per 1M tokens${storage}`;
}

function modelLines(model: ModelEntry): string[] {
  const standardFacts: readonly PriceFact[] =
    model.bands.length > 1 ? ["standard", "long_context"] : ["standard"];

  const prices = model.bands.flatMap((band, index) => [
    `- ${model.displayName}${bandName(model.bands, index)}: input ${dollars.format(band.input)} / output ${dollars.format(band.output)} per 1M tokens — ${citation(model, standardFacts)}`,
    band.batch
      ? `  - Batch: input ${dollars.format(band.batch.input)} / output ${dollars.format(band.batch.output)} per 1M tokens — ${citation(model, ["batch"])}`
      : `  - Batch: not offered — ${citation(model, ["batch"])}`,
    ...(band.cacheOptions.length > 0
      ? band.cacheOptions.map(
          (cache) =>
            `  - ${cachingLine(cache, band.input)} — ${citation(model, ["cache"])}`,
        )
      : [`  - Prompt caching: not offered — ${citation(model, ["cache"])}`]),
  ]);

  return [
    ...prices,
    `  - Context window: ${whole.format(model.contextWindow)} tokens — ${citation(model, ["context_window"])}`,
  ];
}

export function renderPricingSources(models: readonly ModelEntry[]): string {
  const providers = [...new Set(models.map((model) => model.provider))];
  const sections = providers.map((provider) =>
    [
      `## ${provider}`,
      "",
      ...models
        .filter((model) => model.provider === provider)
        .flatMap(modelLines),
    ].join("\n"),
  );
  return `${[
    "# Pricing sources",
    "<!-- Generated from lib/catalog by `pnpm docs:pricing`. Do not edit. -->",
    "Every price the calculator uses, with its official source and the date it was checked. Prices are in USD.",
    ...sections,
  ].join("\n\n")}\n`;
}
