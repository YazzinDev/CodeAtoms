// @vitest-environment jsdom
import { workspaceAdapters } from "../../support/workspaceAdapters";
import { TargetCompiler } from "../../../../src/application/model/TargetCompiler";
import { createElement, forwardRef } from "react";
import type { ReactCodeMirrorProps, ReactCodeMirrorRef } from "@uiw/react-codemirror";
import { act, cleanup, fireEvent, render, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkspaceRepository } from "../../../../src/application/ports/WorkspaceRepository";
import { demoTrace } from "../../../fixtures/demo/demoTrace";
import { CompilationWorkspace } from "../../../../src/presentation/components/pages/CompilationWorkspace";
import { renderWorkspace } from "../../support/renderWorkspace";
import { stubShowModal } from "../../support/dialog";
import { stubResizeObserver } from "../../support/resizeObserver";
import {
  responseWithIncompleteMappings,
  responseWithoutBinary,
} from "../../../fixtures/live-compilation/two-files/partialResponses";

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
  it("allows another attempt after the default example fails to load", async () => {
    // Arrange
    const repository: WorkspaceRepository = {
      loadWorkspace: async () => ({ workspace: null }),
      saveWorkspace: vi.fn(),
    };
    const exampleRepository = {
      ...workspaceAdapters.exampleRepository,
      loadExampleTrace: vi
        .fn(workspaceAdapters.exampleRepository.loadExampleTrace)
        .mockRejectedValueOnce(new Error("Offline")),
    };
    const view = render(
      <CompilationWorkspace
        {...workspaceAdapters}
        exampleRepository={exampleRepository}
        repository={repository}
      />,
    );
    const dialog = await view.findByRole("dialog", { name: "Example unavailable" });
    expect(dialog.textContent).toContain("Could not load the example “Add one”");
    expect(repository.saveWorkspace).not.toHaveBeenCalled();

    // Act
    fireEvent(dialog, new Event("close"));
    fireEvent.click(view.getByRole("button", { name: /^Example:/ }));
    fireEvent.click(view.getByRole("button", { name: "Add one" }));

    // Assert
    expect(await view.findByRole("tab", { name: "AddOne.jack" })).toBeDefined();
    expect(view.queryByRole("dialog")).toBeNull();
    expect(exampleRepository.loadExampleTrace).toHaveBeenCalledTimes(2);
  });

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
    const view = await renderWorkspace(repository);

    await act(async () => {
      fireEvent.change(view.getByLabelText("Open JACK files"), { target: { files: [sourceFile] } });
    });

    const warningDialog = view.getByRole("dialog", { name: "Compilation completed with warnings" });
    expect(warningDialog.textContent).toContain("Binary output is unavailable.");
    expect(
      within(warningDialog)
        .getAllByRole("button")
        .map((button) => button.textContent),
    ).toEqual(["Dismiss"]);
    fireEvent(warningDialog, new Event("close"));

    expect(view.queryByRole("dialog")).toBeNull();
    const workbench = view.getByRole("region", { name: "Compiler Pipeline Workbench" });
    expect(within(workbench).getAllByText("Hack").length).toBeGreaterThan(0);
    expect(within(workbench).queryByText("Binary")).toBeNull();
  });

  it("shows one action for repeated mapping errors and keeps the current trace when opening mappings", async () => {
    const repository: WorkspaceRepository = {
      loadWorkspace: async () => ({ workspace: null }),
      saveWorkspace: async () => {},
    };
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        Response.json(
          {
            diagnostics: [
              { code: "INVALID_VM_HACK_MAPPING", message: "Invalid mapping for add." },
              { code: "INVALID_VM_HACK_MAPPING", message: "Invalid mapping for sub." },
            ],
          },
          { status: 422 },
        ),
      ),
    );
    const sourceFile = new File(["class Main {}"], "Main.jack");
    Object.defineProperty(sourceFile, "text", { value: async () => "class Main {}" });
    const view = await renderWorkspace(repository);
    const workbench = view.getByRole("region", { name: "Compiler Pipeline Workbench" });
    await act(async () => {
      fireEvent.change(view.getByLabelText("Open JACK files"), { target: { files: [sourceFile] } });
    });

    const errorDialog = view.getByRole("dialog", { name: "Compilation error" });
    const openMappingsButton = within(errorDialog).getByRole("button", { name: "Open mappings" });
    expect(within(errorDialog).getByRole("button", { name: "Dismiss" })).toBeDefined();
    fireEvent.click(openMappingsButton);

    expect(view.queryByRole("dialog")).toBeNull();
    const mappingEditor = view.getByRole("region", { name: "Mapping Editor" });
    const backButton = within(mappingEditor).getByRole("button", { name: "Back to compiler" });
    await waitFor(() => expect(document.activeElement).toBe(backButton));

    fireEvent.click(backButton);
    expect(view.getByRole("region", { name: "Compiler Pipeline Workbench" })).toBe(workbench);
    expect(view.queryByRole("dialog")).toBeNull();
  });

  it("opens the mapping editor from an incomplete mappings warning and keeps the VM trace", async () => {
    const repository: WorkspaceRepository = {
      loadWorkspace: async () => ({ workspace: null }),
      saveWorkspace: async () => {},
    };
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(Response.json(responseWithIncompleteMappings)),
    );
    const sourceFile = new File(["class Main {}"], "Main.jack");
    Object.defineProperty(sourceFile, "text", { value: async () => "class Main {}" });
    const view = await renderWorkspace(repository);

    await act(async () => {
      fireEvent.change(view.getByLabelText("Open JACK files"), { target: { files: [sourceFile] } });
    });
    const warningDialog = view.getByRole("dialog", { name: "Compilation completed with warnings" });
    const openMappingsButton = within(warningDialog).getByRole("button", { name: "Open mappings" });
    expect(within(warningDialog).getByRole("button", { name: "Dismiss" })).toBeDefined();
    fireEvent.click(openMappingsButton);

    expect(view.queryByRole("dialog")).toBeNull();
    const mappingEditor = view.getByRole("region", { name: "Mapping Editor" });
    fireEvent.click(within(mappingEditor).getByRole("button", { name: "Back to compiler" }));

    const workbench = view.getByRole("region", { name: "Compiler Pipeline Workbench" });
    expect(within(workbench).getAllByText("VM").length).toBeGreaterThan(0);
    expect(within(workbench).queryByText("Hack")).toBeNull();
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
      const view = await renderWorkspace(repository);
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
      expect(within(errorDialog).getAllByRole("button")).toEqual([dismissButton]);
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
