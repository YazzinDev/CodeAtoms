// @vitest-environment jsdom
import { createElement } from "react";
import { renderStatic } from "../../support/renderStatic";
import { describe, expect, it } from "vitest";
import { FragmentType } from "../../../../src/domain/model/fragment/FragmentType";
import { AstNodeIcon } from "../../../../src/presentation/components/molecules/AstNodeIcon";

describe("AST node icons", () => {
  it.each([
    [FragmentType.CLASS_NODE, "Class"],
    [FragmentType.CLASS_VAR_DEC_NODE, "Variable"],
    [FragmentType.SUBROUTINE_NODE, "Subroutine"],
    [FragmentType.SUBROUTINE_CALL_NODE, "Subroutine"],
    [FragmentType.PARAMETER_NODE, "Variable"],
    [FragmentType.VAR_DEC_NODE, "Variable"],
    [FragmentType.LET_STATEMENT_NODE, "Statement"],
    [FragmentType.IF_STATEMENT_NODE, "Statement"],
    [FragmentType.WHILE_STATEMENT_NODE, "Statement"],
    [FragmentType.DO_STATEMENT_NODE, "Statement"],
    [FragmentType.RETURN_STATEMENT_NODE, "Statement"],
    [FragmentType.STATEMENT_BLOCK_NODE, "Statement"],
    [FragmentType.BINARY_EXPRESSION_NODE, "Expression"],
    [FragmentType.UNARY_EXPRESSION_NODE, "Expression"],
    [FragmentType.OPERATOR_NODE, "Expression"],
    [FragmentType.ARRAY_ACCESS_NODE, "Array access"],
    [FragmentType.ASSIGNMENT_TARGET_NODE, "Assignment target"],
    [FragmentType.VARIABLE_NODE, "Variable"],
    [FragmentType.VARIABLE_REFERENCE_NODE, "Variable"],
    [FragmentType.INTEGER_CONSTANT_NODE, "Integer constant"],
    [FragmentType.STRING_CONSTANT_NODE, "String constant"],
    [FragmentType.KEYWORD_CONSTANT_NODE, "Keyword constant"],
  ])("uses the %s icon category", (fragmentType: FragmentType, expectedTitle: string) => {
    // Arrange
    const icon = createElement(AstNodeIcon, { fragmentType });

    // Act
    const view = renderStatic(icon);

    // Assert
    expect(view.getByTitle(expectedTitle)).toBeDefined();
  });
});
