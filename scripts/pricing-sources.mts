// pnpm docs:pricing    writes PRICING_SOURCES.md from the catalog
// pnpm check:catalog   changes nothing; fails if the catalog has a problem or
//                      PRICING_SOURCES.md is out of date
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { models } from "../lib/catalog";
import { findCatalogProblems } from "../lib/catalog/check";
import { renderPricingSources } from "../lib/catalog/pricing-sources";

const FILE = "PRICING_SOURCES.md";
const checkOnly = process.argv.includes("--check");

const problems = findCatalogProblems(models, new Date());
const expected = renderPricingSources(models);

if (checkOnly) {
  const current = existsSync(FILE) ? readFileSync(FILE, "utf8") : undefined;
  if (current !== expected) {
    problems.push(`${FILE} is out of date. Run "pnpm docs:pricing".`);
  }
}

if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exitCode = 1;
} else if (checkOnly) {
  console.log(`Catalog is valid: ${models.length} models`);
} else {
  writeFileSync(FILE, expected);
  console.log(`Wrote ${FILE}: ${models.length} models`);
}
