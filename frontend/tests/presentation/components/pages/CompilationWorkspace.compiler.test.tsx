// @vitest-environment jsdom
import { createElement, forwardRef } from "react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { ReactCodeMirrorProps, ReactCodeMirrorRef } from "@uiw/react-codemirror";
import { act, cleanup, fireEvent, render, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkspaceRepository } from "../../../../src/application/ports/WorkspaceRepository";
import { CompilationWorkspace } from "../../../../src/presentation/components/pages/CompilationWorkspace";
import { stubResizeObserver } from "../../support/resizeObserver";

vi.mock(import("@uiw/react-codemirror"), async (importOriginal) => ({
  ...(await importOriginal()),
  default: forwardRef<ReactCodeMirrorRef, ReactCodeMirrorProps>(({ value }, _ref) =>
    createElement("pre", null, value),
  ),
}));

beforeEach(() => stubResizeObserver());
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Compiler selection", () => {
  it("changes source controls while retaining the displayed trace and Jack settings", async () => {
    const repository: WorkspaceRepository = {
      loadWorkspace: async () => ({ workspace: null }),
      saveWorkspace: async () => {},
    };
    let view!: ReturnType<typeof render>;
    await act(async () => {
      view = render(<CompilationWorkspace repository={repository} />);
    });
    const header = view.getByRole("heading", { name: "Compiler Explorer" }).closest("header")!;
    expect(
      within(header)
        .getAllByRole("button")
        .map((button) => button.getAttribute("aria-label") ?? button.textContent),
    ).toEqual([
      "Open files",
      "Select compiler",
      "Toggle optimizations",
      "Mappings",
      "Open example",
    ]);
    expect(
      view.getByRole("button", { name: "Select compiler" }).querySelector("[data-desktop-label]")
        ?.textContent,
    ).toBe("Compiler: Jack");
    expect(
      view.getByRole("button", { name: "Open example" }).querySelector("[data-desktop-label]")
        ?.textContent,
    ).toBe("Example: Two classes");
    expect((view.getByRole("button", { name: "Mappings" }) as HTMLButtonElement).disabled).toBe(
      true,
    );
    const workbench = view.getByRole("region", { name: "Compiler Pipeline Workbench" });
    const originalHeadings = within(workbench)
      .getAllByRole("heading")
      .map((heading) => heading.textContent);
    fireEvent.click(view.getByRole("button", { name: "Toggle optimizations" }));
    fireEvent.click(view.getByLabelText("Constant Folding"));
    fireEvent.click(view.getByRole("button", { name: "Select compiler" }));
    expect(view.getByText("Select compiler")).toBeDefined();

    fireEvent.click(view.getByRole("button", { name: "Pascal" }));

    expect(view.queryByRole("button", { name: "Toggle optimizations" })).toBeNull();
    expect(view.queryByRole("button", { name: "Mappings" })).toBeNull();
    expect(
      view.getByRole("button", { name: "Select compiler" }).querySelector("[data-desktop-label]")
        ?.textContent,
    ).toBe("Compiler: Pascal");
    const pascalInput = view.getByLabelText("Open Pascal file") as HTMLInputElement;
    expect(pascalInput.accept).toBe(".pas");
    expect(pascalInput.multiple).toBe(false);
    expect(
      within(workbench)
        .getAllByRole("heading")
        .map((heading) => heading.textContent),
    ).toEqual(originalHeadings);

    fireEvent.click(view.getByRole("button", { name: "Select compiler" }));
    fireEvent.click(view.getByRole("button", { name: "Jack" }));
    fireEvent.click(view.getByRole("button", { name: "Toggle optimizations" }));
    expect((view.getByLabelText("Constant Folding") as HTMLInputElement).checked).toBe(false);
    const jackInput = view.getByLabelText("Open JACK files") as HTMLInputElement;
    expect(jackInput.accept).toBe(".jack");
    expect(jackInput.multiple).toBe(true);
  });

  it("uploads a Pascal program and displays its returned source representation", async () => {
    const repository: WorkspaceRepository = {
      loadWorkspace: async () => ({ workspace: null }),
      saveWorkspace: async () => {},
    };
    const pascalTraceJson = readFileSync(
      resolve("../backend/src/test/resources/trace-contract/custom-representation.expected.json"),
      "utf8",
    );
    const fetchRequest = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ trace: JSON.parse(pascalTraceJson), warnings: [] })),
      );
    vi.stubGlobal("fetch", fetchRequest);
    let view!: ReturnType<typeof render>;
    await act(async () => {
      view = render(<CompilationWorkspace repository={repository} />);
    });
    fireEvent.click(view.getByRole("button", { name: "Select compiler" }));
    fireEvent.click(view.getByRole("button", { name: "Pascal" }));
    const sourceFile = new File(["42"], "Example.pas");
    Object.defineProperty(sourceFile, "text", { value: async () => "42" });

    await act(async () => {
      fireEvent.change(view.getByLabelText("Open Pascal file"), {
        target: { files: [sourceFile] },
      });
    });

    expect(fetchRequest).toHaveBeenCalledWith(
      "/api/compilations/pascal",
      expect.objectContaining({
        body: JSON.stringify({ source: { sourceFileName: "Example.pas", sourceCode: "42" } }),
      }),
    );
    expect(view.getByRole("tab", { name: "Example.pas" })).toBeDefined();
    expect(
      view.getByRole("button", { name: "Open example" }).querySelector("[data-desktop-label]")
        ?.textContent,
    ).toBe("Example: None");
    expect(
      within(view.getByRole("region", { name: "Compiler Pipeline Workbench" })).getByText(
        "Pascal source",
      ),
    ).toBeDefined();
  });
});
