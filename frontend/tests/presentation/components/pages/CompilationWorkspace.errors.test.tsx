// @vitest-environment jsdom
import { TargetCompiler } from "../../../../src/application/model/TargetCompiler";
import { createElement, forwardRef } from "react";
import type { ReactCodeMirrorProps, ReactCodeMirrorRef } from "@uiw/react-codemirror";
import { act, cleanup, fireEvent, render, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkspaceRepository } from "../../../../src/application/ports/WorkspaceRepository";
import { demoTrace } from "../../../../src/infrastructure/demo/demoTrace";
import { CompilationWorkspace } from "../../../../src/presentation/components/pages/CompilationWorkspace";
import { stubShowModal } from "../../support/dialog";
import { stubResizeObserver } from "../../support/resizeObserver";
import { responseWithoutBinary } from "../../../fixtures/live-compilation/two-files/responseWithoutBinary";

vi.mock(import("@uiw/react-codemirror"), async (importOriginal) => ({
  ...(await importOriginal()),
  default: forwardRef<ReactCodeMirrorRef, ReactCodeMirrorProps>(({ value }, _ref) =>
    createElement("pre", null, value),
  ),
}));

beforeEach(() => {
  stubShowModal();
  stubResizeObserver();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Project diagnostics dialogs", () => {
  it("shows a ROM warning and keeps the new trace through Hack after dismissal", async () => {
    const repository: WorkspaceRepository = {
      loadWorkspace: async () => ({ workspace: null }),
      saveWorkspace: async () => {},
    };
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(JSON.stringify(responseWithoutBinary))),
    );
    const sourceFile = new File(["class Main {}"], "Main.jack");
    Object.defineProperty(sourceFile, "text", { value: async () => "class Main {}" });
    let view!: ReturnType<typeof render>;
    await act(async () => {
      view = render(<CompilationWorkspace repository={repository} />);
    });

    await act(async () => {
      fireEvent.change(view.getByLabelText("Open JACK files"), { target: { files: [sourceFile] } });
    });

    const warningDialog = view.getByRole("dialog", { name: "Compilation completed with warnings" });
    expect(warningDialog.textContent).toContain("Binary output is unavailable.");
    fireEvent(warningDialog, new Event("close"));

    expect(view.queryByRole("dialog")).toBeNull();
    const workbench = view.getByRole("region", { name: "Compiler Pipeline Workbench" });
    expect(within(workbench).getAllByText("Hack").length).toBeGreaterThan(0);
    expect(within(workbench).queryByText("Binary")).toBeNull();
  });
  it.each([
    { failureKind: "compiler", message: "Missing closing brace." },
    { failureKind: "connection", message: "Spring backend is unreachable." },
  ])(
    "dismisses a $failureKind error and displays a later failure",
    async ({ failureKind, message }) => {
      // Arrange
      const repository: WorkspaceRepository = {
        loadWorkspace: async () => ({
          workspace: {
            sources: [],
            selectedCompiler: TargetCompiler.JACK,
            selectedOptimizationRules: [],
            trace: demoTrace,
          },
        }),
        saveWorkspace: async () => {},
      };
      vi.stubGlobal(
        "fetch",
        vi.fn(async () => {
          if (failureKind === "connection") {
            throw new Error("Connection refused");
          }
          return new Response(
            JSON.stringify({
              diagnostics: [
                { code: "SYNTAX_ERROR", message, sourceFileName: "Broken.jack", line: 1 },
              ],
            }),
            { status: 422 },
          );
        }),
      );
      const brokenSourceFile = new File(["class Broken {"], "Broken.jack");
      Object.defineProperty(brokenSourceFile, "text", { value: async () => "class Broken {" });
      let view!: ReturnType<typeof render>;
      await act(async () => {
        view = render(<CompilationWorkspace repository={repository} />);
      });
      const displayedWorkbench = view.getByRole("region", { name: "Compiler Pipeline Workbench" });
      const stageTitles = within(displayedWorkbench)
        .getAllByRole("heading")
        .map((heading) => heading.textContent);
      const fileInput = view.getByLabelText("Open JACK files");
      await act(async () => {
        fireEvent.change(fileInput, { target: { files: [brokenSourceFile] } });
      });
      const errorDialog = view.getByRole("dialog", { name: "Compilation error" });
      expect(errorDialog.textContent).toContain(message);
      const dismissButton = within(errorDialog).getByRole<HTMLButtonElement>("button", {
        name: "Dismiss",
      });
      expect(dismissButton.type).toBe("submit");
      expect(dismissButton.form?.method).toBe("dialog");

      // Act
      fireEvent(errorDialog, new Event("close"));

      // Assert
      expect(view.queryByRole("dialog")).toBeNull();
      expect(view.getByRole("region", { name: "Compiler Pipeline Workbench" })).toBe(
        displayedWorkbench,
      );
      expect(
        within(displayedWorkbench)
          .getAllByRole("heading")
          .map((heading) => heading.textContent),
      ).toEqual(stageTitles);
      await act(async () => {
        fireEvent.change(fileInput, { target: { files: [brokenSourceFile] } });
      });
      expect(view.getByRole("dialog", { name: "Compilation error" }).textContent).toContain(
        message,
      );
    },
  );
});
