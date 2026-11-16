import { describe, expect, it } from "vitest";
import {
  parseMappingDrafts,
  serializeMappingDrafts,
} from "../../../src/infrastructure/serialization/VmHackMappingFile";

describe("VM to Hack mapping files", () => {
  it("round trips partial drafts and preserves empty lines", () => {
    const drafts = { "push constant {value}": "@{value}\nD=A\n", add: "// draft\n" };
    expect(parseMappingDrafts(serializeMappingDrafts(drafts))).toEqual(drafts);
  });

  it("normalizes operand names used by imported mappings", () => {
    const fileText = JSON.stringify({
      mappings: [
        { vm: "push constant {number}", hack: ["@{number}", "D=A"] },
        { vm: "push static {offset}", hack: ["@{class}.{offset}"] },
      ],
    });
    expect(parseMappingDrafts(fileText)).toEqual({
      "push constant {value}": "@{value}\nD=A",
      "push static {index}": "@{class}.{index}",
    });
  });

  it("rejects malformed files and duplicate or unknown variants", () => {
    for (const fileText of [
      "{",
      "{}",
      '{"mappings":[{"vm":"add","hack":[3]}]}',
      '{"mappings":[{"vm":"add","hack":[]},{"vm":"add","hack":[]}]}',
      '{"mappings":[{"vm":"unknown","hack":[]}]}',
    ]) {
      expect(() => parseMappingDrafts(fileText)).toThrow();
    }
  });
});
