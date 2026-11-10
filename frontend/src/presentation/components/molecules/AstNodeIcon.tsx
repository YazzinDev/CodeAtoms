import "./AstNodeIcon.css";
import { SvgIcon } from "../atoms/SvgIcon";
import { AstFragmentType } from "../../../domain/model/fragment/AstFragmentType";
import type { FragmentType } from "../../../domain/model/fragment/FragmentType";
import classIconUrl from "../../assets/icons/ast/class.svg";
import subroutineIconUrl from "../../assets/icons/ast/subroutine.svg";
import statementIconUrl from "../../assets/icons/ast/statement.svg";
import expressionIconUrl from "../../assets/icons/ast/expression.svg";
import leafIconUrl from "../../assets/icons/ast/leaf.svg";
import targetIconUrl from "../../assets/icons/ast/target.svg";
import keywordIconUrl from "../../assets/icons/ast/keyword.svg";
import integerIconUrl from "../../assets/icons/ast/integer.svg";
import stringIconUrl from "../../assets/icons/ast/string.svg";
import variableIconUrl from "../../assets/icons/ast/variable.svg";
import arrayIconUrl from "../../assets/icons/ast/array.svg";

interface AstNodeIconProps {
  readonly fragmentType?: FragmentType;
}

type NodeCategory =
  | "class"
  | "subroutine"
  | "statement"
  | "expression"
  | "target"
  | "keyword"
  | "integer"
  | "string"
  | "variable"
  | "array"
  | "leaf";

interface CategoryIconDefinition {
  readonly iconUrl: string;
  readonly title: string;
  readonly modifierClassName: string;
}

const CATEGORY_ICON_DEFINITIONS: Record<NodeCategory, CategoryIconDefinition> = {
  class: {
    iconUrl: classIconUrl,
    title: "Class",
    modifierClassName: "representation-tree__icon--class",
  },
  subroutine: {
    iconUrl: subroutineIconUrl,
    title: "Subroutine",
    modifierClassName: "representation-tree__icon--subroutine",
  },
  statement: {
    iconUrl: statementIconUrl,
    title: "Statement",
    modifierClassName: "representation-tree__icon--statement",
  },
  expression: {
    iconUrl: expressionIconUrl,
    title: "Expression",
    modifierClassName: "representation-tree__icon--expression",
  },
  target: {
    iconUrl: targetIconUrl,
    title: "Assignment target",
    modifierClassName: "representation-tree__icon--target",
  },
  keyword: {
    iconUrl: keywordIconUrl,
    title: "Keyword constant",
    modifierClassName: "representation-tree__icon--keyword",
  },
  integer: {
    iconUrl: integerIconUrl,
    title: "Integer constant",
    modifierClassName: "representation-tree__icon--integer",
  },
  string: {
    iconUrl: stringIconUrl,
    title: "String constant",
    modifierClassName: "representation-tree__icon--string",
  },
  variable: {
    iconUrl: variableIconUrl,
    title: "Variable",
    modifierClassName: "representation-tree__icon--variable",
  },
  array: {
    iconUrl: arrayIconUrl,
    title: "Array access",
    modifierClassName: "representation-tree__icon--variable",
  },
  leaf: {
    iconUrl: leafIconUrl,
    title: "Terminal / Literal",
    modifierClassName: "representation-tree__icon--default",
  },
};

const AST_NODE_CATEGORIES = new Map<FragmentType, NodeCategory>([
  [AstFragmentType.CLASS_NODE, "class"],
  [AstFragmentType.CLASS_VAR_DEC_NODE, "variable"],
  [AstFragmentType.SUBROUTINE_NODE, "subroutine"],
  [AstFragmentType.PARAMETER_NODE, "variable"],
  [AstFragmentType.VAR_DEC_NODE, "variable"],
  [AstFragmentType.LET_STATEMENT_NODE, "statement"],
  [AstFragmentType.IF_STATEMENT_NODE, "statement"],
  [AstFragmentType.WHILE_STATEMENT_NODE, "statement"],
  [AstFragmentType.DO_STATEMENT_NODE, "statement"],
  [AstFragmentType.RETURN_STATEMENT_NODE, "statement"],
  [AstFragmentType.STATEMENT_BLOCK_NODE, "statement"],
  [AstFragmentType.BINARY_EXPRESSION_NODE, "expression"],
  [AstFragmentType.UNARY_EXPRESSION_NODE, "expression"],
  [AstFragmentType.OPERATOR_NODE, "expression"],
  [AstFragmentType.ARRAY_ACCESS_NODE, "array"],
  [AstFragmentType.ASSIGNMENT_TARGET_NODE, "target"],
  [AstFragmentType.SUBROUTINE_CALL_NODE, "subroutine"],
  [AstFragmentType.VARIABLE_NODE, "variable"],
  [AstFragmentType.VARIABLE_REFERENCE_NODE, "variable"],
  [AstFragmentType.INTEGER_CONSTANT_NODE, "integer"],
  [AstFragmentType.STRING_CONSTANT_NODE, "string"],
  [AstFragmentType.KEYWORD_CONSTANT_NODE, "keyword"],
]);

/**
 * Visual symbol differentiating AST node categories.
 * Renders lightweight vector graphics loaded from external SVG assets.
 */
export function AstNodeIcon(props: AstNodeIconProps) {
  const nodeCategory: NodeCategory =
    props.fragmentType === undefined
      ? "leaf"
      : (AST_NODE_CATEGORIES.get(props.fragmentType) ?? "leaf");
  const iconDefinition: CategoryIconDefinition = CATEGORY_ICON_DEFINITIONS[nodeCategory];

  return (
    <span
      className={`representation-tree__icon ${iconDefinition.modifierClassName}`}
      title={iconDefinition.title}
    >
      <SvgIcon iconUrl={iconDefinition.iconUrl} size="0.875rem" />
    </span>
  );
}
