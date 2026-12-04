import { describe, expect, it } from "vitest";
import type { Representation } from "../../../src/domain/model/representation/Representation";
import { buildFragmentLabels } from "../../../src/presentation/model/buildFragmentLabels";

describe("fragment label index", () => {
  it("indexes text labels, tree labels and fallbacks in the same map", () => {
    const representations: Representation[] = [
      {
        id: "vm",
        sources: [],
        displayName: "VM",
        fragments: [
          { id: "block", type: "VM_INSTRUCTION_BLOCK" },
          { id: "push", type: "MEMORY_ACCESS_INSTRUCTION" },
          { id: "add", type: "ARITHMETIC_INSTRUCTION" },
          { id: "unmapped", type: "VARIABLE_REFERENCE" },
          { id: "unknown", type: "UNKNOWN_FRAGMENT_TYPE" },
        ],
        content: {
          text: "push constant 2\r\nadd",
          fragmentTextMappings: [
            { fragmentId: "push", ranges: [{ startOffset: 0, endOffset: 14 }] },
          ],
          lineNumberMappings: [{ fragmentId: "add", lineNumber: 2 }],
        },
      },
      {
        id: "ast",
        sources: [],
        displayName: "AST",
        fragments: [
          { id: "function", type: "SUBROUTINE_NODE" },
          { id: "return", type: "RETURN_STATEMENT_NODE" },
          { id: "blank", type: "STATEMENT_BLOCK_NODE" },
        ],
        content: {
          root: {
            fragmentId: "function",
            label: "Function Main.run",
            children: [
              { fragmentId: "return", label: "Return", children: [] },
              { fragmentId: "blank", label: " ", children: [] },
            ],
          },
        },
      },
    ];

    const labelByFragmentId = buildFragmentLabels(representations);

    expect(labelByFragmentId).toEqual(
      new Map([
        ["block", "Instruction block"],
        ["push", "push constant 2"],
        ["add", "add"],
        ["unmapped", "Fragment"],
        ["unknown", "Fragment"],
        ["function", "Function Main.run"],
        ["return", "Return"],
        ["blank", "Fragment"],
      ]),
    );
  });

  it("gives a fragment with several ranges the label from its first occurrence", () => {
    const labelByFragmentId = buildFragmentLabels([
      {
        id: "source",
        sources: [],
        displayName: "Jack",
        fragments: [{ id: "variable", type: "VARIABLE_REFERENCE" }],
        content: {
          text: "x + y",
          lineNumberMappings: [],
          fragmentTextMappings: [
            {
              fragmentId: "variable",
              ranges: [
                { startOffset: 0, endOffset: 0 },
                { startOffset: 4, endOffset: 4 },
              ],
            },
          ],
        },
      },
    ]);

    expect(labelByFragmentId.get("variable")).toBe("x");
  });
});
