import { describe, expect, it } from "vitest";
import { EditorState } from "@codemirror/state";
import { ensureSyntaxTree } from "@codemirror/language";
import { classHighlighter, highlightTree, tagHighlighter, tags } from "@lezer/highlight";
import { representationSyntaxExtension } from "../../../../src/presentation/codemirror/syntax/representationSyntaxExtension";

/** Reads syntax categories from the same extension installed by the representation viewer. */
function highlightedTokens(source: string, syntax: string) {
  const editorState = EditorState.create({
    doc: source,
    extensions: representationSyntaxExtension(syntax, source),
  });
  const syntaxTree = ensureSyntaxTree(editorState, source.length, 1000);
  if (syntaxTree === null) {
    throw new Error(`No syntax tree for ${syntax}`);
  }
  const tokens: { text: string; classes: string }[] = [];
  highlightTree(
    syntaxTree,
    [
      classHighlighter,
      tagHighlighter([{ tag: tags.function(tags.variableName), class: "tok-function" }]),
    ],
    (from, to, classes) => {
      tokens.push({ text: source.slice(from, to), classes });
    },
  );
  return tokens;
}

describe("Representation syntax", () => {
  it("highlights JACK keywords and literals", () => {
    // Arrange
    const source =
      'class Main { function void run() { var int push; let push = 42; do Output.printString("// literal"); return; } }';

    // Act
    const tokens = highlightedTokens(source, "jack");

    // Assert
    expect(tokens).toContainEqual({ text: "class", classes: "tok-keyword" });
    expect(tokens).toContainEqual({ text: "42", classes: "tok-number" });
    expect(tokens).toContainEqual({ text: '"// literal"', classes: "tok-string" });
    expect(tokens.find((token) => token.text === "push")?.classes).not.toBe("tok-keyword");
  });

  it("keeps multiline comment contents out of JACK syntax", () => {
    // Arrange
    const source =
      "class Main { function void run() { var int x; /* class\nreturn 12 */ let x = 1; // return\nreturn; } }";

    // Act
    const tokens = highlightedTokens(source, "jack");

    // Assert
    expect(
      tokens.filter((token) => token.classes === "tok-keyword").map((token) => token.text),
    ).toEqual(["class", "function", "var", "let", "return"]);
    expect(
      tokens.filter((token) => token.classes === "tok-number").map((token) => token.text),
    ).toEqual(["1"]);
  });

  it("recognizes VM segments and hyphenated branch instructions", () => {
    // Arrange
    const source = "push constant 7\nif-goto Main.LOOP\ncall Math.multiply 2";

    // Act
    const tokens = highlightedTokens(source, "vm");

    // Assert
    expect(tokens).toContainEqual({ text: "if-goto", classes: "tok-keyword" });
    expect(tokens).toContainEqual({ text: "constant", classes: "tok-namespace" });
    expect(tokens).toContainEqual({ text: "7", classes: "tok-number" });
  });

  it("recognizes Hack registers, jumps, addresses and comments", () => {
    // Arrange
    const source = "@R13\nD=M+1;JGT // jump\n(LOOP)\n@42";

    // Act
    const tokens = highlightedTokens(source, "hack");

    // Assert
    expect(tokens).toContainEqual({ text: "R13", classes: "tok-variableName" });
    expect(tokens).toContainEqual({ text: "D", classes: "tok-variableName2" });
    expect(tokens).toContainEqual({ text: "M", classes: "tok-variableName2" });
    expect(tokens).toContainEqual({ text: "JGT", classes: "tok-keyword" });
    expect(tokens).toContainEqual({ text: "LOOP", classes: "tok-labelName" });
    expect(tokens).toContainEqual({ text: "42", classes: "tok-number" });
    expect(tokens).toContainEqual({ text: "// jump", classes: "tok-comment" });
  });

  it("distinguishes JACK types, calls and constant keywords", () => {
    // Arrange
    const source =
      "class Main { function boolean ready() { var Array data; do Output.printInt(1); return true; } }";

    // Act
    const tokens = highlightedTokens(source, "jack");

    // Assert
    expect(tokens).toContainEqual({ text: "Main", classes: "tok-typeName" });
    expect(tokens).toContainEqual({ text: "boolean", classes: "tok-typeName" });
    expect(tokens).toContainEqual({ text: "Array", classes: "tok-typeName" });
    expect(tokens).toContainEqual({ text: "ready", classes: "tok-variableName tok-function" });
    expect(tokens).toContainEqual({ text: "printInt", classes: "tok-variableName tok-function" });
    expect(tokens).toContainEqual({ text: "true", classes: "tok-atom" });
  });

  it("distinguishes VM call targets and branch labels", () => {
    // Arrange
    const source = "function Main.run 0\nlabel LOOP\ncall Helper.value 0\nif-goto LOOP";

    // Act
    const tokens = highlightedTokens(source, "vm");

    // Assert
    expect(tokens).toContainEqual({ text: "Main.run", classes: "tok-variableName tok-function" });
    expect(tokens).toContainEqual({
      text: "Helper.value",
      classes: "tok-variableName tok-function",
    });
    expect(tokens.filter((token) => token.text === "LOOP")).toEqual([
      { text: "LOOP", classes: "tok-labelName" },
      { text: "LOOP", classes: "tok-labelName" },
    ]);
  });

  it("distinguishes Hack labels from symbolic variables, including forward references", () => {
    // Arrange
    const source = "@LOOP\n@counter\n(LOOP)\n@counter";

    // Act
    const tokens = highlightedTokens(source, "hack");

    // Assert
    expect(tokens.filter((token) => token.text === "LOOP").map((token) => token.classes)).toEqual([
      "tok-labelName",
      "tok-labelName",
    ]);
    expect(
      tokens.filter((token) => token.text === "counter").map((token) => token.classes),
    ).toEqual(["tok-variableName", "tok-variableName"]);
  });

  it("separates declaration types, call receivers and subroutine names", () => {
    // Arrange
    const source =
      "class Main { function void run() { var Square square; let square = Square.new(); do square.draw(); return; } }";

    // Act
    const tokens = highlightedTokens(source, "jack");

    // Assert
    expect(tokens.filter((token) => token.text === "Square").map((token) => token.classes)).toEqual(
      ["tok-typeName", "tok-variableName"],
    );
    expect(tokens).toContainEqual({ text: "new", classes: "tok-variableName tok-function" });
    expect(tokens).toContainEqual({ text: "draw", classes: "tok-variableName tok-function" });
  });

  it("treats this as a JACK keyword constant", () => {
    // Arrange
    const source = "class Main { constructor Main new() { return this; } }";

    // Act
    const tokens = highlightedTokens(source, "jack");

    // Assert
    expect(tokens).toContainEqual({ text: "this", classes: "tok-atom" });
  });

  it("highlights Pascal constructs without treating comments or strings as code", () => {
    const source = "program Demo; var x: integer; begin x := 2 + 3; writeln('if'); { var } end.";
    const tokens = highlightedTokens(source, "pascal");
    expect(tokens).toContainEqual({ text: "program", classes: "tok-keyword" });
    expect(tokens).toContainEqual({ text: "integer", classes: "tok-typeName" });
    expect(tokens).toContainEqual({ text: "2", classes: "tok-number" });
    expect(tokens).toContainEqual({ text: "'if'", classes: "tok-string" });
    expect(tokens).toContainEqual({ text: "{ var }", classes: "tok-comment" });
  });

  it("keeps longer Pascal identifiers distinct from keywords and types", () => {
    const source = "program programName; var integerValue: integer; begin integerValue := 1 end.";
    const tokens = highlightedTokens(source, "pascal");
    expect(tokens).toContainEqual({ text: "program", classes: "tok-keyword" });
    expect(tokens).toContainEqual({ text: "programName", classes: "tok-variableName" });
    expect(tokens).toContainEqual({ text: "integerValue", classes: "tok-variableName" });
    expect(tokens).toContainEqual({ text: "integer", classes: "tok-typeName" });
  });

  it("highlights Pascal code while the program is incomplete", () => {
    const source = "program Example; begin writeln(42";
    const tokens = highlightedTokens(source, "pascal");
    expect(tokens).toContainEqual({ text: "begin", classes: "tok-keyword" });
    expect(tokens).toContainEqual({ text: "writeln", classes: "tok-keyword" });
    expect(tokens).toContainEqual({ text: "42", classes: "tok-number" });
  });

  it("highlights Jasmin directives, instructions and literals", () => {
    const source =
      ".method public static run([Ljava/lang/String;)V\n  ldc 2\n  iadd\n  return\n.end method";
    const tokens = highlightedTokens(source, "jasmin");
    expect(tokens).toContainEqual({ text: ".method", classes: "tok-keyword" });
    expect(tokens).toContainEqual({ text: "ldc", classes: "tok-keyword" });
    expect(tokens).toContainEqual({ text: "iadd", classes: "tok-keyword" });
    expect(tokens).toContainEqual({ text: "2", classes: "tok-number" });
    expect(tokens).toContainEqual({ text: "Ljava/lang/String;", classes: "tok-typeName" });
  });

  it("keeps longer Jasmin symbols distinct from instruction names", () => {
    const source = "iadd\niaddResult:\npop2Suffix:\ngetstatic Example/iadd I";
    const tokens = highlightedTokens(source, "jasmin");
    expect(tokens).toContainEqual({ text: "iadd", classes: "tok-keyword" });
    expect(tokens).toContainEqual({ text: "iaddResult", classes: "tok-labelName" });
    expect(tokens).toContainEqual({ text: "pop2Suffix", classes: "tok-labelName" });
    expect(tokens).toContainEqual({ text: "Example/iadd", classes: "tok-variableName" });
  });

  it.each([undefined, "unknown"])("leaves %s without language tokens", (syntax) => {
    // Arrange
    const source = "0000000000000010";

    // Act
    const editorState = EditorState.create({
      doc: source,
      extensions: representationSyntaxExtension(syntax, source),
    });
    const syntaxTree = ensureSyntaxTree(editorState, source.length);

    // Assert
    expect(syntaxTree).toBeNull();
  });
});
