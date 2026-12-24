import { describe, expect, it } from "vitest";
import {
  workloadLineSchema,
  workloadSchema,
  type WorkloadLine,
} from "@/lib/schemas/workload";

function makeLine(changes: Partial<WorkloadLine> = {}): WorkloadLine {
  return {
    id: crypto.randomUUID(),
    modelId: "example/model-1.5",
    requestsPerMonth: 40_000,
    inputTokens: 3_000,
    outputTokens: 300,
    taskType: "chat",
    quality: "good_enough",
    repeatedPrefixShare: 0.7,
    batchableShare: 0,
    alreadyCaching: false,
    alreadyBatching: false,
    ...changes,
  };
}

const makeLines = (count: number) =>
  Array.from({ length: count }, () => makeLine());

const isValidLine = (line: unknown) => workloadLineSchema.safeParse(line).success;
const isValidWorkload = (lines: unknown) =>
  workloadSchema.safeParse({ schemaVersion: 1, lines }).success;

describe("workload line", () => {
  it.each([
    { requestsPerMonth: 1 },
    { requestsPerMonth: 1_000_000_000 },
    { inputTokens: 1, outputTokens: 1 },
    { inputTokens: 10_000_000 },
    { repeatedPrefixShare: 0, batchableShare: 0 },
    { repeatedPrefixShare: 1, batchableShare: 1 },
  ])("accepts %j", (changes) => {
    expect(isValidLine(makeLine(changes))).toBe(true);
  });

  it.each([
    { requestsPerMonth: 0 },
    { requestsPerMonth: 1_000_000_001 },
    { requestsPerMonth: 1.5 },
    { requestsPerMonth: Number.NaN },
    { requestsPerMonth: "40000" },
    { inputTokens: 0 },
    { inputTokens: 10_000_001 },
    { outputTokens: -1 },
    { repeatedPrefixShare: -0.01 },
    { repeatedPrefixShare: 1.01 },
    { batchableShare: Number.POSITIVE_INFINITY },
    { taskType: "translation" },
    { quality: "best" },
    { modelId: "" },
    { modelId: "Acme Corp's model" },
    { modelId: "../secrets" },
    { id: "Acme Corp support bot" },
    { alreadyCaching: null },
  ])("rejects %j", (changes) => {
    expect(isValidLine({ ...makeLine(), ...changes })).toBe(false);
  });

  it.each(Object.keys(makeLine()))("requires %s", (field) => {
    const line = Object.fromEntries(
      Object.entries(makeLine()).filter(([name]) => name !== field),
    );
    expect(isValidLine(line)).toBe(false);
  });

  it("rejects extra fields, such as a cost sent by the browser", () => {
    expect(isValidLine({ ...makeLine(), monthlyCost: 1 })).toBe(false);
  });
});

describe("workload", () => {
  it.each([1, 10])("accepts %d lines", (count) => {
    expect(isValidWorkload(makeLines(count))).toBe(true);
  });

  it.each([0, 11])("rejects %d lines", (count) => {
    expect(isValidWorkload(makeLines(count))).toBe(false);
  });

  it("rejects two lines with the same id", () => {
    const line = makeLine();
    expect(isValidWorkload([line, line])).toBe(false);
  });

  it("rejects an unknown schema version", () => {
    const workload = { schemaVersion: 2, lines: makeLines(1) };
    expect(workloadSchema.safeParse(workload).success).toBe(false);
  });
});
