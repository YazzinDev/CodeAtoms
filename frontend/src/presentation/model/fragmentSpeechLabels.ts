import { BinaryFragmentType } from "../../domain/model/fragment/BinaryFragmentType";
import type { FragmentType } from "../../domain/model/fragment/FragmentType";
import { HackFragmentType } from "../../domain/model/fragment/HackFragmentType";
import { JackFragmentType } from "../../domain/model/fragment/JackFragmentType";
import { JasminFragmentType } from "../../domain/model/fragment/JasminFragmentType";
import { PascalFragmentType } from "../../domain/model/fragment/PascalFragmentType";
import { VmFragmentType } from "../../domain/model/fragment/VmFragmentType";

type TextFragmentType =
  | BinaryFragmentType
  | HackFragmentType
  | JackFragmentType
  | JasminFragmentType
  | PascalFragmentType
  | VmFragmentType;

type FragmentSpeech = string | ((fragmentText: string) => string);

export const fallbackFragmentLabel = "Fragment";

// A plain label is enough for types that only need a name in text views.
const fragmentSpeech = {
  [JackFragmentType.CLASS]: describeJackDeclaration,
  [JackFragmentType.CLASS_VAR_DEC]: normalizeFragmentText,
  [JackFragmentType.FIELD_VARIABLE]: withPrefix("Field"),
  [JackFragmentType.STATIC_VARIABLE]: withPrefix("Static"),
  [JackFragmentType.SUBROUTINE]: describeJackDeclaration,
  [JackFragmentType.PARAMETER]: normalizeFragmentText,
  [JackFragmentType.LOCAL_VAR_DEC]: normalizeFragmentText,
  [JackFragmentType.LOCAL_VARIABLE]: withPrefix("Local"),
  [JackFragmentType.LET_STATEMENT]: "Assignment",
  [JackFragmentType.IF_STATEMENT]: "If statement",
  [JackFragmentType.WHILE_STATEMENT]: "While loop",
  [JackFragmentType.DO_STATEMENT]: "Do statement",
  [JackFragmentType.RETURN_STATEMENT]: "Return statement",
  [JackFragmentType.STATEMENT_BLOCK]: "Statement block",
  [JackFragmentType.BINARY_EXPRESSION]: "Binary expression",
  [JackFragmentType.UNARY_EXPRESSION]: "Unary expression",
  [JackFragmentType.ARRAY_ACCESS]: "Array access",
  [JackFragmentType.ASSIGNMENT_TARGET]: describeAssignmentTarget,
  [JackFragmentType.SUBROUTINE_CALL]: "Subroutine call",
  [JackFragmentType.INTEGER_CONSTANT]: normalizeFragmentText,
  [JackFragmentType.STRING_CONSTANT]: normalizeFragmentText,
  [JackFragmentType.KEYWORD_CONSTANT]: normalizeFragmentText,
  [JackFragmentType.VARIABLE_REFERENCE]: normalizeFragmentText,
  [JackFragmentType.OPERATOR]: normalizeFragmentText,

  [PascalFragmentType.PASCAL_PROGRAM]: describePascalDeclaration,
  [PascalFragmentType.PASCAL_VARIABLE_DECLARATION]: normalizeFragmentText,
  [PascalFragmentType.PASCAL_GLOBAL_VARIABLE]: withPrefix("Global"),
  [PascalFragmentType.PASCAL_LOCAL_VARIABLE]: withPrefix("Local"),
  [PascalFragmentType.PASCAL_FUNCTION]: describePascalDeclaration,
  [PascalFragmentType.PASCAL_PROCEDURE]: describePascalDeclaration,
  [PascalFragmentType.PASCAL_PARAMETER]: withPrefix("Parameter"),
  [PascalFragmentType.PASCAL_TYPE]: normalizeFragmentText,
  [PascalFragmentType.PASCAL_STATEMENT_BLOCK]: "Statement block",
  [PascalFragmentType.PASCAL_ASSIGNMENT]: "Assignment",
  [PascalFragmentType.PASCAL_ASSIGNMENT_TARGET]: withPrefix("Target"),
  [PascalFragmentType.PASCAL_IF_STATEMENT]: "If statement",
  [PascalFragmentType.PASCAL_WHILE_STATEMENT]: "While loop",
  [PascalFragmentType.PASCAL_WRITELN_STATEMENT]: "Write line statement",
  [PascalFragmentType.PASCAL_BINARY_EXPRESSION]: "Binary expression",
  [PascalFragmentType.PASCAL_UNARY_EXPRESSION]: "Unary expression",
  [PascalFragmentType.PASCAL_SUBROUTINE_CALL]: "Subroutine call",
  [PascalFragmentType.PASCAL_VARIABLE_REFERENCE]: normalizeFragmentText,
  [PascalFragmentType.PASCAL_INTEGER_CONSTANT]: normalizeFragmentText,
  [PascalFragmentType.PASCAL_DOUBLE_CONSTANT]: normalizeFragmentText,
  [PascalFragmentType.PASCAL_STRING_CONSTANT]: normalizeFragmentText,
  [PascalFragmentType.PASCAL_BOOLEAN_CONSTANT]: normalizeFragmentText,
  [PascalFragmentType.PASCAL_OPERATOR]: normalizeFragmentText,
  [PascalFragmentType.PASCAL_SYNTAX]: "Syntax token",

  [VmFragmentType.VM_INSTRUCTION_BLOCK]: "Instruction block",
  [VmFragmentType.VM_INSTRUCTION]: normalizeFragmentText,
  [VmFragmentType.ARITHMETIC_INSTRUCTION]: normalizeFragmentText,
  [VmFragmentType.MEMORY_ACCESS_INSTRUCTION]: normalizeFragmentText,
  [VmFragmentType.BRANCH_INSTRUCTION]: normalizeFragmentText,
  [VmFragmentType.FUNCTION_CALL_INSTRUCTION]: normalizeFragmentText,
  [VmFragmentType.RETURN_INSTRUCTION]: normalizeFragmentText,

  [HackFragmentType.HACK_INSTRUCTION_BLOCK]: "Instruction block",
  [HackFragmentType.A_INSTRUCTION]: "Address instruction",
  [HackFragmentType.C_INSTRUCTION]: "Compute instruction",
  [HackFragmentType.LABEL]: describeHackLabel,
  [HackFragmentType.HACK_DEST]: normalizeFragmentText,
  [HackFragmentType.HACK_COMP]: normalizeFragmentText,
  [HackFragmentType.HACK_JUMP]: normalizeFragmentText,
  [HackFragmentType.HACK_ADDRESS_VALUE]: normalizeFragmentText,

  [BinaryFragmentType.BINARY_INSTRUCTION_BLOCK]: "Instruction block",
  [BinaryFragmentType.BINARY_INSTRUCTION]: "Binary instruction",
  [BinaryFragmentType.BINARY_LINE_ADDRESS]: "Line address",
  [BinaryFragmentType.BINARY_LABEL]: "Label",
  [BinaryFragmentType.BINARY_OPCODE]: normalizeFragmentText,
  [BinaryFragmentType.BINARY_COMP]: normalizeFragmentText,
  [BinaryFragmentType.BINARY_DEST]: normalizeFragmentText,
  [BinaryFragmentType.BINARY_JUMP]: normalizeFragmentText,
  [BinaryFragmentType.BINARY_ADDRESS_VALUE]: normalizeFragmentText,

  [JasminFragmentType.JASMIN_DOCUMENT]: "Document",
  [JasminFragmentType.JASMIN_PROGRAM]: "Program",
  [JasminFragmentType.JASMIN_FIELD]: "Field",
  [JasminFragmentType.JASMIN_METHOD]: "Method",
  [JasminFragmentType.JASMIN_PARAMETER_TYPE]: "Parameter type",
  [JasminFragmentType.JASMIN_STATEMENT_BLOCK]: "Statement block",
  [JasminFragmentType.JASMIN_ASSIGNMENT_BLOCK]: "Assignment",
  [JasminFragmentType.JASMIN_RETURN]: "Return",
  [JasminFragmentType.JASMIN_STORE_LOCAL]: normalizeFragmentText,
  [JasminFragmentType.JASMIN_LOAD_LOCAL]: normalizeFragmentText,
  [JasminFragmentType.JASMIN_STORE_GLOBAL]: normalizeFragmentText,
  [JasminFragmentType.JASMIN_LOAD_GLOBAL]: normalizeFragmentText,
  [JasminFragmentType.JASMIN_CONSTANT]: normalizeFragmentText,
  [JasminFragmentType.JASMIN_INSTRUCTION]: normalizeFragmentText,
  [JasminFragmentType.JASMIN_CAST]: normalizeFragmentText,
  [JasminFragmentType.JASMIN_IF_BLOCK]: "If statement",
  [JasminFragmentType.JASMIN_WHILE_BLOCK]: "While loop",
  [JasminFragmentType.JASMIN_WRITELN_BLOCK]: "Write line block",
  [JasminFragmentType.JASMIN_METHOD_CALL]: describeJasminMethodCall,
  [JasminFragmentType.JASMIN_COMPARISON]: "Comparison",
  [JasminFragmentType.JASMIN_BINARY_EXPRESSION]: "Binary expression",
  [JasminFragmentType.JASMIN_CAST_EXPRESSION]: "Type conversion",
  [JasminFragmentType.JASMIN_UNARY_EXPRESSION]: "Unary expression",
  [JasminFragmentType.JASMIN_BOOLEAN_NOT]: "Boolean negation",
} satisfies Record<TextFragmentType, FragmentSpeech>;

const fragmentSpeechByType = new Map<FragmentType, FragmentSpeech>(Object.entries(fragmentSpeech));

/** Reads code only for fragment types whose labels depend on their contents. */
export function describeTextFragment(
  fragmentType: FragmentType | undefined,
  readText: () => string,
): string {
  const speech = fragmentType === undefined ? undefined : fragmentSpeechByType.get(fragmentType);
  return typeof speech === "function" ? speech(readText()) : (speech ?? fallbackFragmentLabel);
}

/** Uses the visible tree label and gives unlabeled nodes an accessible name. */
export function describeTreeFragment(label: string): string {
  return label.trim() ? label : fallbackFragmentLabel;
}

function normalizeFragmentText(fragmentText: string): string {
  return fragmentText.trim().replace(/\s+/g, " ") || fallbackFragmentLabel;
}

function withPrefix(prefix: string): (fragmentText: string) => string {
  return (fragmentText) =>
    fragmentText.trim()
      ? `${prefix} ${normalizeFragmentText(fragmentText)}`
      : fallbackFragmentLabel;
}

function describeJackDeclaration(fragmentText: string): string {
  const declarationText = fragmentText.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, " ");
  const declaration =
    /^\s*(class|function|method|constructor)\s+([A-Za-z_]\w*)(?:\s+([A-Za-z_]\w*))?/.exec(
      declarationText,
    );
  const category = declaration?.[1];
  const name = category === "class" ? declaration?.[2] : declaration?.[3];
  return category && name
    ? `${category.charAt(0).toUpperCase()}${category.slice(1)} ${name}`
    : fallbackFragmentLabel;
}

function describePascalDeclaration(fragmentText: string): string {
  const declarationText = fragmentText.replace(/\(\*[\s\S]*?\*\)|\{[\s\S]*?\}|\/\/[^\r\n]*/g, " ");
  const declaration = /^\s*(program|function|procedure)\s+([A-Za-z_]\w*)/i.exec(declarationText);
  return declaration
    ? `${declaration[1].charAt(0).toUpperCase()}${declaration[1].slice(1)} ${declaration[2]}`
    : fallbackFragmentLabel;
}

function describeAssignmentTarget(fragmentText: string): string {
  const name = /^\s*([A-Za-z_]\w*)/.exec(fragmentText)?.[1];
  return name ? `Target ${name}` : fallbackFragmentLabel;
}

function describeHackLabel(fragmentText: string): string {
  // Hack label fragments include the surrounding parentheses.
  const labelName = fragmentText.trim().slice(1, -1).replace(/_+/g, " ").trim();
  return labelName ? `Label ${labelName}` : fallbackFragmentLabel;
}

function describeJasminMethodCall(fragmentText: string): string {
  // The template emits argument instructions before the final invocation.
  const invocation =
    fragmentText
      .trim()
      .split(/[\r\n]+/)
      .at(-1) ?? "";
  return normalizeFragmentText(invocation);
}
