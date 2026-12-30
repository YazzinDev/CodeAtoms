import { afterEach, describe, expect, it, vi } from "vitest";
import { mappingValidator } from "../../src/infrastructure/VmHackMappingValidationClient";

const mapping = { vm: "add", hack: ["@0"] };
const stackPointer = {
  address: 0,
  initialValue: 258,
  expectedValue: 257,
  actualValue: 257,
  passed: true,
};
const input = { address: 257, initialValue: 2, expectedValue: null, actualValue: 2, passed: null };
const completedCase = {
  name: "Stack pointer",
  passed: true,
  stopReason: "COMPLETED",
  expectedProgramCounter: 1,
  actualProgramCounter: 1,
  executedCycles: 1,
  ramChecks: [stackPointer, input],
};
const report = { vmPattern: mapping.vm, passed: true, cases: [completedCase] };

afterEach(() => vi.unstubAllGlobals());

describe("VM mapping validation responses", () => {
  it("preserves checked and unchecked RAM cells for the requested pattern", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(report)));

    const result = await mappingValidator.validate(mapping, new AbortController().signal);

    expect(result).toEqual({ passed: true, cases: [completedCase] });
  });

  it.each([
    ["a different VM pattern", { ...report, vmPattern: "sub" }],
    ["an empty case list", { ...report, cases: [] }],
    [
      "a failed case in a passing report",
      { ...report, cases: [{ ...completedCase, passed: false }] },
    ],
    [
      "a passing case without RAM checks",
      { ...report, cases: [{ ...completedCase, ramChecks: [] }] },
    ],
    [
      "a RAM mismatch marked as passing",
      {
        ...report,
        cases: [{ ...completedCase, ramChecks: [{ ...stackPointer, actualValue: 258 }] }],
      },
    ],
    [
      "a checked RAM cell with no comparison result",
      {
        ...report,
        cases: [
          {
            ...completedCase,
            ramChecks: [stackPointer, { ...input, expectedValue: 2 }],
          },
        ],
      },
    ],
  ])("rejects a report with %s", async (_reason, payload) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(payload)));

    const result = mappingValidator.validate(mapping, new AbortController().signal);

    await expect(result).rejects.toThrow("invalid mapping validation report");
  });
});
