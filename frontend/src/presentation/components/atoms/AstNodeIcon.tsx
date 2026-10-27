import "./AstNodeIcon.css";
import { FragmentType } from "../../../domain/model/fragment/FragmentType";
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
    modifierClassName: "representation-tree__icon--literal",
  },
  string: {
    iconUrl: stringIconUrl,
    title: "String constant",
    modifierClassName: "representation-tree__icon--literal",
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

const AST_NODE_CATEGORIES: Partial<Record<FragmentType, NodeCategory>> = {
  [FragmentType.CLASS_NODE]: "class",
  [FragmentType.CLASS_VAR_DEC_NODE]: "variable",
  [FragmentType.SUBROUTINE_NODE]: "subroutine",
  [FragmentType.PARAMETER_NODE]: "variable",
  [FragmentType.VAR_DEC_NODE]: "variable",
  [FragmentType.LET_STATEMENT_NODE]: "statement",
  [FragmentType.IF_STATEMENT_NODE]: "statement",
  [FragmentType.WHILE_STATEMENT_NODE]: "statement",
  [FragmentType.DO_STATEMENT_NODE]: "statement",
  [FragmentType.RETURN_STATEMENT_NODE]: "statement",
  [FragmentType.STATEMENT_BLOCK_NODE]: "statement",
  [FragmentType.BINARY_EXPRESSION_NODE]: "expression",
  [FragmentType.UNARY_EXPRESSION_NODE]: "expression",
  [FragmentType.OPERATOR_NODE]: "expression",
  [FragmentType.ARRAY_ACCESS_NODE]: "array",
  [FragmentType.ASSIGNMENT_TARGET_NODE]: "target",
  [FragmentType.SUBROUTINE_CALL_NODE]: "subroutine",
  [FragmentType.VARIABLE_NODE]: "variable",
  [FragmentType.VARIABLE_REFERENCE_NODE]: "variable",
  [FragmentType.INTEGER_CONSTANT_NODE]: "integer",
  [FragmentType.STRING_CONSTANT_NODE]: "string",
  [FragmentType.KEYWORD_CONSTANT_NODE]: "keyword",
};

/**
 * Visual symbol differentiating AST node categories.
 * Renders lightweight vector graphics loaded from external SVG assets.
 */
export function AstNodeIcon(props: AstNodeIconProps) {
  const nodeCategory: NodeCategory =
    props.fragmentType === undefined ? "leaf" : (AST_NODE_CATEGORIES[props.fragmentType] ?? "leaf");
  const iconDefinition: CategoryIconDefinition = CATEGORY_ICON_DEFINITIONS[nodeCategory];

  return (
    <span
      className={`representation-tree__icon ${iconDefinition.modifierClassName}`}
      title={iconDefinition.title}
    >
      <span
        className="representation-tree__icon-mask"
        style={{
          maskImage: `url("${iconDefinition.iconUrl}")`,
          WebkitMaskImage: `url("${iconDefinition.iconUrl}")`,
        }}
        aria-hidden="true"
      />
    </span>
  );
}
