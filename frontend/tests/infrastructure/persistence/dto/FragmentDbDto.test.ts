import { describe, expect, it } from "vitest";
import { FragmentDbDtoSchema } from "../../../../src/infrastructure/persistence/dto/FragmentDbDto";

describe("Stored fragment DTO", () => {
  it("preserves a producer-defined fragment type", () => {
    // Arrange
    const fragment = { id: "P_1", type: "PASCAL_ASSIGNMENT" };

    // Act
    const storedFragment = FragmentDbDtoSchema.parse(fragment);

    // Assert
    expect(storedFragment).toEqual(fragment);
  });

  it.each(["", " ", "\t\n"])("rejects a blank fragment type", (fragmentType: string) => {
    // Arrange
    const fragment = { id: "P_1", type: fragmentType };

    // Act
    const parsingResult = FragmentDbDtoSchema.safeParse(fragment);

    // Assert
    expect(parsingResult.success).toBe(false);
  });
});
