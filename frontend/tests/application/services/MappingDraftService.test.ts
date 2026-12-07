import { describe, expect, it } from "vitest";
import {
  applyMappingValidation,
  mergeMappingDrafts,
  selectMappings,
} from "../../../src/application/services/MappingDraftService";

describe("Mapping approval", () => {
  it("ignores a result for replaced text even if the replacement already passed", () => {
    const drafts = mergeMappingDrafts({}, { add: "D=M" });
    const approved = applyMappingValidation(drafts, "add", "D=M", true);

    const result = applyMappingValidation(approved, "add", "D=A", false);

    expect(selectMappings(result).vmHackMappings).toEqual([{ vm: "add", hack: ["D=M"] }]);
  });

  it("requires a new check after editing and reverting approved text", () => {
    const approved = { add: { hackText: "D=M", approvedHackText: "D=M" } };

    const edited = mergeMappingDrafts(approved, { add: "D=A" });
    const reverted = mergeMappingDrafts(edited, { add: "D=M" });

    expect(selectMappings(reverted).mappingDrafts).toEqual({ add: "D=M" });
    expect(selectMappings(reverted).vmHackMappings).toEqual([]);
  });
});
