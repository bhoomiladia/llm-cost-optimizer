import { expect, it } from "vitest";
import { renderPricingSources } from "@/lib/catalog/pricing-sources";
import type { ModelEntry } from "@/lib/catalog/types";

// Fictional models that cover the shapes a provider's pricing can take.
const base = {
  provider: "Example",
  developer: "Example",
  size: "small",
  openWeight: false,
  contextWindow: 200_000,
  priceSources: [
    {
      url: "https://example.com/pricing",
      checkedAt: "2026-06-15",
      covers: ["standard", "batch", "cache", "long_context"],
    },
    {
      url: "https://example.com/models",
      checkedAt: "2026-06-16",
      covers: ["context_window"],
    },
  ],
} as const;

const plain: ModelEntry = {
  ...base,
  id: "other/plain",
  provider: "Other",
  displayName: "Plain",
  bands: [
    {
      upToInputTokens: null,
      input: 0.0375,
      output: 1,
      batch: null,
      cacheOptions: [],
    },
  ],
};

const detailed: ModelEntry = {
  ...base,
  id: "example/detailed",
  displayName: "Detailed",
  bands: [
    {
      upToInputTokens: 100_000,
      input: 2,
      output: 10,
      batch: { input: 1, output: 5 },
      cacheOptions: [
        {
          mode: "automatic",
          minTokens: 1_024,
          ttlMinutes: null,
          read: 0.2,
          write: null,
          storagePerHour: null,
        },
      ],
    },
    {
      upToInputTokens: null,
      input: 4,
      output: 20,
      batch: null,
      cacheOptions: [
        {
          mode: "explicit",
          minTokens: 0,
          ttlMinutes: 60,
          read: 0.4,
          write: 5,
          storagePerHour: 1,
        },
      ],
    },
  ],
};

it("writes every price with its source and date, grouped by provider", () => {
  const pricing = "https://example.com/pricing — checked 2026-06-15";
  const windowLine =
    "  - Context window: 200,000 tokens — https://example.com/models — checked 2026-06-16";

  const text = renderPricingSources([detailed, plain]);

  expect(text.slice(text.indexOf("## "))).toBe(
    [
      "## Example",
      "",
      `- Detailed (up to 100,000 input tokens): input $2.00 / output $10.00 per 1M tokens — ${pricing}`,
      `  - Batch: input $1.00 / output $5.00 per 1M tokens — ${pricing}`,
      `  - Prompt caching (lifetime not published, on by default, from 1,024 tokens): write $2.00 / read $0.20 per 1M tokens — ${pricing}`,
      `- Detailed (over 100,000 input tokens): input $4.00 / output $20.00 per 1M tokens — ${pricing}`,
      `  - Batch: not offered — ${pricing}`,
      `  - Prompt caching (1 hour, opt-in, from 0 tokens): write $5.00 / read $0.40 per 1M tokens + $1.00 storage per 1M tokens per hour — ${pricing}`,
      windowLine,
      "",
      "## Other",
      "",
      `- Plain: input $0.0375 / output $1.00 per 1M tokens — ${pricing}`,
      `  - Batch: not offered — ${pricing}`,
      `  - Prompt caching: not offered — ${pricing}`,
      windowLine,
      "",
    ].join("\n"),
  );
});
