import { count, eq, sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { getDb, type Db } from "@/lib/db/client";
import { events, leads, rateLimits, reports } from "@/lib/db/schema";
import { createTestDatabase, testDatabaseUrl } from "./test-database";

// Skipping is only for local runs. In CI a missing database must fail.
it.runIf(process.env.CI)("has a database in CI", () => {
  expect(testDatabaseUrl).toBeTruthy();
});

describe.skipIf(!testDatabaseUrl)("database schema", () => {
  let db: Db;
  let url: string;
  let drop: (() => Promise<void>) | undefined;

  beforeAll(async () => {
    ({ db, url, drop } = await createTestDatabase(testDatabaseUrl ?? ""));
  });
  afterAll(() => drop?.());

  async function insertReport(slug: string) {
    const [report] = await db
      .insert(reports)
      .values({
        slug,
        workload: { schemaVersion: 1, lines: [] },
        result: {},
        currentMonthlyUsd: "9999999999999.1234",
        optimizedMonthlyUsd: "1",
        savingsMonthlyUsd: "1",
        status: "high",
        intakeMethod: "manual",
        engineVersion: "test",
        catalogVersion: "test",
      })
      .returning();
    if (!report) throw new Error("The report was not saved");
    return report;
  }

  it("can run the migrations again without changing anything", async () => {
    await expect(
      migrate(db, { migrationsFolder: "drizzle" }),
    ).resolves.not.toThrow();
  });

  it("connects through getDb", async () => {
    vi.stubEnv("DATABASE_URL", url);
    const shared = getDb();
    try {
      expect(getDb()).toBe(shared);
      expect(await shared.select({ total: count() }).from(events)).toEqual([
        { total: 0 },
      ]);
    } finally {
      vi.unstubAllEnvs();
      await shared.$client.end();
    }
  });

  it("keeps the exact amount for very large reports", async () => {
    const report = await insertReport("large");
    expect(report.currentMonthlyUsd).toBe("9999999999999.1234");
  });

  it("deletes a report's leads and events with it", async () => {
    const { id: reportId } = await insertReport("deleted");
    await db
      .insert(leads)
      .values({ reportId, email: "a@example.com", intent: "save_report" });
    await db.insert(events).values({ reportId, name: "test" });

    await db.delete(reports).where(eq(reports.id, reportId));

    expect(await db.$count(leads, eq(leads.reportId, reportId))).toBe(0);
    expect(await db.$count(events, eq(events.reportId, reportId))).toBe(0);
  });

  it("counts every simultaneous rate-limit hit", async () => {
    const hit = () =>
      db
        .insert(rateLimits)
        .values({
          bucket: "test",
          subjectHash: "hash",
          windowStart: new Date(0),
          count: 1,
        })
        .onConflictDoUpdate({
          target: [
            rateLimits.bucket,
            rateLimits.subjectHash,
            rateLimits.windowStart,
          ],
          set: { count: sql`${rateLimits.count} + 1` },
        })
        .returning({ count: rateLimits.count });

    const results = await Promise.all(Array.from({ length: 20 }, hit));

    // Each caller must see a different number, or two could share one slot.
    const seen = results.flat().map((row) => row.count);
    expect(seen.sort((a, b) => a - b)).toEqual(
      Array.from({ length: 20 }, (_, index) => index + 1),
    );
  });

  describe("rejects", () => {
    // Raw SQL, because TypeScript already stops most of these.
    const report = (slug: string, status: string, method: string) =>
      `INSERT INTO reports (slug, workload, result, current_monthly_usd,
         optimized_monthly_usd, savings_monthly_usd, status, intake_method,
         engine_version, catalog_version)
       VALUES ('${slug}', '{}', '{}', 1, 1, 1, '${status}', '${method}', 't', 't')`;
    const lead = (column: string, value: string) =>
      `INSERT INTO leads (report_id, email, intent${column && `, ${column}`})
       SELECT id, 'taken@example.com', 'save_report'${value && `, '${value}'`}
       FROM reports WHERE slug = 'existing'`;

    beforeAll(async () => {
      await insertReport("existing");
      await db.$client.query(lead("", ""));
    });

    it.each([
      ["an unknown report status", report("x", "great", "ai"), "reports_status_check"],
      ["an unknown intake method", report("x", "high", "magic"), "reports_intake_method_check"],
      ["a duplicate slug", report("existing", "high", "ai"), "reports_slug_unique"],
      ["a duplicate lead", lead("", ""), "leads_report_email_intent_unique"],
      ["an unknown spend band", lead("monthly_spend_band", "lots"), "leads_monthly_spend_band_check"],
      ["an unknown email status", lead("email_status", "lost"), "leads_email_status_check"],
      [
        "an unknown intent",
        `INSERT INTO leads (report_id, email, intent)
         SELECT id, 'b@example.com', 'spam' FROM reports WHERE slug = 'existing'`,
        "leads_intent_check",
      ],
      [
        "a lead without a report",
        `INSERT INTO leads (report_id, email, intent)
         VALUES (gen_random_uuid(), 'b@example.com', 'book_call')`,
        "leads_report_id_reports_id_fk",
      ],
      [
        "a negative budget",
        "INSERT INTO llm_budget_days VALUES ('2026-01-01', -1)",
        "llm_budget_days_committed_check",
      ],
      [
        "an unknown LLM call status",
        `INSERT INTO llm_calls (day, model, prompt_version, reserved_micro_usd, status)
         VALUES ('2026-01-01', 'm', '1', 1, 'odd')`,
        "llm_calls_status_check",
      ],
    ])("%s", async (_name, statement, constraint) => {
      await expect(db.$client.query(statement)).rejects.toMatchObject({
        constraint,
      });
    });
  });
});
