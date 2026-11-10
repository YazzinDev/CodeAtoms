// @vitest-environment jsdom
import { createElement } from "react";
import { renderStatic } from "../../support/renderStatic";
import { describe, expect, it } from "vitest";
import type { FragmentType } from "../../../../src/domain/model/fragment/FragmentType";
import { AstFragmentType } from "../../../../src/domain/model/fragment/AstFragmentType";
import { AstNodeIcon } from "../../../../src/presentation/components/molecules/AstNodeIcon";

describe("AST node icons", () => {
  it.each([
    [AstFragmentType.CLASS_NODE, "Class"],
    [AstFragmentType.CLASS_VAR_DEC_NODE, "Variable"],
    [AstFragmentType.SUBROUTINE_NODE, "Subroutine"],
    [AstFragmentType.SUBROUTINE_CALL_NODE, "Subroutine"],
    [AstFragmentType.PARAMETER_NODE, "Variable"],
    [AstFragmentType.VAR_DEC_NODE, "Variable"],
    [AstFragmentType.LET_STATEMENT_NODE, "Statement"],
    [AstFragmentType.IF_STATEMENT_NODE, "Statement"],
    [AstFragmentType.WHILE_STATEMENT_NODE, "Statement"],
    [AstFragmentType.DO_STATEMENT_NODE, "Statement"],
    [AstFragmentType.RETURN_STATEMENT_NODE, "Statement"],
    [AstFragmentType.STATEMENT_BLOCK_NODE, "Statement"],
    [AstFragmentType.BINARY_EXPRESSION_NODE, "Expression"],
    [AstFragmentType.UNARY_EXPRESSION_NODE, "Expression"],
    [AstFragmentType.OPERATOR_NODE, "Expression"],
    [AstFragmentType.ARRAY_ACCESS_NODE, "Array access"],
    [AstFragmentType.ASSIGNMENT_TARGET_NODE, "Assignment target"],
    [AstFragmentType.VARIABLE_NODE, "Variable"],
    [AstFragmentType.VARIABLE_REFERENCE_NODE, "Variable"],
    [AstFragmentType.INTEGER_CONSTANT_NODE, "Integer constant"],
    [AstFragmentType.STRING_CONSTANT_NODE, "String constant"],
    [AstFragmentType.KEYWORD_CONSTANT_NODE, "Keyword constant"],
  ])("uses the %s icon category", (fragmentType: FragmentType, expectedTitle: string) => {
    // Arrange
    const icon = createElement(AstNodeIcon, { fragmentType });

    // Act
    const view = renderStatic(icon);

    // Assert
    expect(view.getByTitle(expectedTitle)).toBeDefined();
  });

  it.each(["PASCAL_ASSIGNMENT", "toString", "__proto__"])(
    "uses the default icon for unfamiliar type %s",
    (fragmentType: string) => {
      // Arrange
      const icon = createElement(AstNodeIcon, { fragmentType });

      // Act
      const view = renderStatic(icon);

      // Assert
      expect(view.getByTitle("Terminal / Literal")).toBeDefined();
    },
  );
});
