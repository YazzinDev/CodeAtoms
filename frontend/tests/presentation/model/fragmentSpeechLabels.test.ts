import { describe, expect, it } from "vitest";
import {
  describeTextFragment,
  describeTreeFragment,
} from "../../../src/presentation/model/fragmentSpeechLabels";

describe("fragment speech labels", () => {
  it.each([
    { type: "IF_STATEMENT", code: "if (x < 2) { return x; }", label: "If statement" },
    { type: "PASCAL_IF_STATEMENT", code: "if x < 2 then Writeln(x)", label: "If statement" },
    { type: "CLASS", code: "class Main {\n  function void run() {}", label: "Class Main" },
    { type: "CLASS", code: "class /* comment */ Main {}", label: "Class Main" },
    { type: "CLASS", code: "unrecognized declaration", label: "Fragment" },
    { type: "SUBROUTINE", code: "function /* comment */ void run() {}", label: "Function run" },
    { type: "SUBROUTINE", code: "method int value() { return 1; }", label: "Method value" },
    {
      type: "SUBROUTINE",
      code: "constructor Main new() { return this; }",
      label: "Constructor new",
    },
    { type: "PASCAL_PROGRAM", code: "program {comment} Main;", label: "Program Main" },
    {
      type: "PASCAL_FUNCTION",
      code: "function (* comment *) value(): integer;",
      label: "Function value",
    },
    { type: "PASCAL_PROCEDURE", code: "procedure // comment\n run();", label: "Procedure run" },
    { type: "CLASS_VAR_DEC", code: "field int count;", label: "field int count;" },
    { type: "STATIC_VARIABLE", code: "count", label: "Static count" },
    { type: "LOCAL_VAR_DEC", code: "var int x;", label: "var int x;" },
    { type: "LOCAL_VARIABLE", code: "x", label: "Local x" },
    { type: "LOCAL_VARIABLE", code: " ", label: "Fragment" },
    { type: "PARAMETER", code: "int value", label: "int value" },
    { type: "LET_STATEMENT", code: "let x =\n  1 + 2;", label: "Assignment" },
    { type: "RETURN_STATEMENT", code: "return;", label: "Return statement" },
    { type: "RETURN_STATEMENT", code: "return x;", label: "Return statement" },
    { type: "VARIABLE_REFERENCE", code: "x", label: "x" },
    { type: "VARIABLE_REFERENCE", code: "", label: "Fragment" },
    { type: "ASSIGNMENT_TARGET", code: "x", label: "Target x" },
    { type: "ASSIGNMENT_TARGET", code: "values[i + 1]", label: "Target values" },
    { type: "BINARY_EXPRESSION", code: "x + 1", label: "Binary expression" },
    { type: "WHILE_STATEMENT", code: "while (x < 2) { let x = x + 1; }", label: "While loop" },
    { type: "STATEMENT_BLOCK", code: "return x;", label: "Statement block" },
    { type: "PASCAL_VARIABLE_DECLARATION", code: "x: integer;", label: "x: integer;" },
    { type: "PASCAL_ASSIGNMENT", code: "x :=\n  x + 1;", label: "Assignment" },
    {
      type: "VM_INSTRUCTION_BLOCK",
      code: "push local 0\npush local 1",
      label: "Instruction block",
    },
    { type: "MEMORY_ACCESS_INSTRUCTION", code: "push local 0", label: "push local 0" },
    { type: "BRANCH_INSTRUCTION", code: "if-goto IF_TRUE0", label: "if-goto IF_TRUE0" },
    { type: "A_INSTRUCTION", code: "@SP", label: "Address instruction" },
    { type: "C_INSTRUCTION", code: "M=D", label: "Compute instruction" },
    { type: "HACK_ADDRESS_VALUE", code: "SP", label: "SP" },
    { type: "LABEL", code: "(INIT_0)", label: "Label INIT 0" },
    { type: "HACK_DEST", code: "M", label: "M" },
    { type: "HACK_COMP", code: "D", label: "D" },
    { type: "HACK_COMP", code: "M+1", label: "M+1" },
    { type: "HACK_COMP", code: "D|M", label: "D|M" },
    { type: "HACK_JUMP", code: "JMP", label: "JMP" },
    { type: "BINARY_DEST", code: "010", label: "010" },
    {
      type: "BINARY_INSTRUCTION",
      code: "1111110000010000",
      label: "Binary instruction",
    },
    { type: "BINARY_INSTRUCTION_BLOCK", code: "1111110000010000", label: "Instruction block" },
    { type: "OPERATOR", code: "<", label: "<" },
    { type: "PASCAL_OPERATOR", code: "<>", label: "<>" },
    { type: "NEW_FRAGMENT_TYPE", code: "return longCode;", label: "Fragment" },
    { type: "JASMIN_CONSTANT", code: "ldc 1", label: "ldc 1" },
    { type: "JASMIN_CONSTANT", code: 'ldc "first\nsecond"', label: 'ldc "first second"' },
    { type: "JASMIN_CAST", code: "i2d", label: "i2d" },
    { type: "JASMIN_LOAD_GLOBAL", code: "getstatic Main/x I", label: "getstatic Main/x I" },
    { type: "JASMIN_STORE_GLOBAL", code: "putstatic Main/x I", label: "putstatic Main/x I" },
    {
      type: "JASMIN_METHOD_CALL",
      code: "invokestatic Main/value()I",
      label: "invokestatic Main/value()I",
    },
    {
      type: "JASMIN_METHOD_CALL",
      code: "iload 0\ninvokestatic Main/value(I)I",
      label: "invokestatic Main/value(I)I",
    },
    { type: "RETURN_INSTRUCTION", code: "return", label: "return" },
    { type: "JASMIN_RETURN", code: "return", label: "Return" },
    { type: "JASMIN_RETURN", code: "iload 0\nireturn", label: "Return" },
  ])("labels a text fragment of type $type as $label", ({ type, code, label }) => {
    expect(describeTextFragment(type, () => code)).toBe(label);
  });

  it("uses visible labels from the AST and parse tree", () => {
    expect(describeTreeFragment("If")).toBe("If");
    expect(describeTreeFragment("Return")).toBe("Return");
    expect(describeTreeFragment("Argument int x")).toBe("Argument int x");
    expect(describeTreeFragment("Local int x")).toBe("Local int x");
    expect(describeTreeFragment("Target x")).toBe("Target x");
    expect(describeTreeFragment("Function Main.run")).toBe("Function Main.run");
    expect(describeTreeFragment("Writeln")).toBe("Writeln");
    expect(describeTreeFragment("")).toBe("Fragment");
    expect(describeTreeFragment(" ")).toBe("Fragment");
  });

  it("uses the type for a block without reading its contents", () => {
    const blockLabel = describeTextFragment("VM_INSTRUCTION_BLOCK", () => {
      throw new Error("An instruction block should be announced by type");
    });
    expect(blockLabel).toBe("Instruction block");
  });

  it("preserves complete names and individual instructions", () => {
    const name = `Main.${"longMethodName".repeat(7)}`;
    const treeLabel = `Function ${name}`;
    const instruction = `call ${name} 0`;

    expect(describeTreeFragment(treeLabel)).toBe(treeLabel);
    expect(describeTextFragment("FUNCTION_CALL_INSTRUCTION", () => instruction)).toBe(instruction);
  });

  it("keeps literal values from tree labels", () => {
    expect(describeTreeFragment('String "example"')).toBe('String "example"');
    expect(describeTreeFragment("String 'example'")).toBe("String 'example'");
  });
});
