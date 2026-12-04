// @vitest-environment jsdom
import { createElement, forwardRef } from "react";
import type { ReactCodeMirrorProps, ReactCodeMirrorRef } from "@uiw/react-codemirror";
import { cleanup, fireEvent, render, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { demoTrace } from "../../../../src/infrastructure/demo/demoTrace";
import { CompilerExplorerPage } from "../../../../src/presentation/components/pages/CompilerExplorerPage";
import { osModuleTrace } from "../../../fixtures/live-compilation/compilationTraces";
import { stubResizeObserver } from "../../support/resizeObserver";

vi.mock(import("@uiw/react-codemirror"), async (importOriginal) => ({
  ...(await importOriginal()),
  default: forwardRef<ReactCodeMirrorRef, ReactCodeMirrorProps>(({ value }, _ref) =>
    createElement("pre", null, value),
  ),
}));

beforeEach(() => {
  stubResizeObserver();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Representation restoration", () => {
  it("prepares every source panel and shares one viewer across files until the trace changes", () => {
    const trace = osModuleTrace();
    const sources = new Map([
      ["Helper.jack", "First.unit"],
      ["Other.jack", "Second.unit"],
    ]);
    const projectTrace = {
      ...trace,
      representations: trace.representations.map((representation) => ({
        ...representation,
        id: `stage-${representation.id}`,
        displayName: representation.id,
        sources: representation.sources.map((source) => sources.get(source)!),
      })),
    };
    const view = render(<CompilerExplorerPage trace={projectTrace} />);
    const secondFileEditor = view.container.querySelector("section[hidden] pre");
    const sharedEditor = view.getByRole("region", { name: "HACK" }).querySelector("pre");
    const firstFileTree = view.getByRole("application", { name: "AST_0" });
    expect(secondFileEditor).not.toBeNull();
    expect(sharedEditor).not.toBeNull();

    fireEvent.click(view.getByRole("tab", { name: "Second.unit" }));
    expect(view.getByRole("region", { name: "JACK_1" }).querySelector("pre")).toBe(
      secondFileEditor,
    );
    expect(view.getByRole("region", { name: "HACK" }).querySelector("pre")).toBe(sharedEditor);
    expect(view.queryByRole("application", { name: "AST_0" })).toBeNull();
    fireEvent.click(view.getByRole("tab", { name: "First.unit" }));
    expect(view.getByRole("application", { name: "AST_0" })).toBe(firstFileTree);

    view.rerender(<CompilerExplorerPage trace={{ ...projectTrace }} />);
    expect(sharedEditor?.isConnected).toBe(false);
    expect(view.getByRole("region", { name: "HACK" }).querySelector("pre")).not.toBeNull();
  });

  it("shows all representations for a source with unfamiliar stages", () => {
    const trace = {
      ...demoTrace,
      representations: demoTrace.representations.map((representation, representationIndex) => ({
        ...representation,

        displayName: `View ${representationIndex}`,
        sources: ["Example.pas"],
      })),
    };

    const view = render(<CompilerExplorerPage trace={trace} />);

    expect(view.getByRole("tab", { name: "Example.pas" })).toBeDefined();
    expect(
      view.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent),
    ).toEqual(trace.representations.map((representation) => representation.displayName));
  });

  it("shows a hidden shared representation again after switching tabs", () => {
    const view = render(<CompilerExplorerPage trace={osModuleTrace()} />);
    fireEvent.click(view.getByRole("button", { name: "Hide Hack panel" }));
    expect(view.queryByRole("heading", { name: "Hack" })).toBeNull();

    fireEvent.click(view.getByRole("tab", { name: "Other.jack" }));

    expect(view.getByRole("heading", { name: "Hack" })).toBeDefined();
  });

  it("reopens only the chosen panel and hides the plus when every view is open", () => {
    // Arrange
    const view = render(<CompilerExplorerPage trace={demoTrace} />);
    expect(view.queryByRole("button", { name: "Reopen tabs and representations" })).toBeNull();
    fireEvent.click(view.getByRole("button", { name: "Hide Jack panel" }));
    fireEvent.click(view.getByRole("button", { name: "Hide VM panel" }));
    const reopenButton = view.getByRole("button", {
      name: "Reopen tabs and representations",
    });

    // Act
    fireEvent.click(reopenButton);
    const representationChoices = within(view.getByRole("group", { name: "Representations" }));
    expect(
      representationChoices.getAllByRole("button").map((button) => button.textContent),
    ).toEqual(["Jack", "VM"]);
    fireEvent.click(representationChoices.getByRole("button", { name: "Jack" }));

    // Assert
    expect(view.getByRole("heading", { name: "Jack" })).toBeDefined();
    expect(view.queryByRole("heading", { name: "VM" })).toBeNull();
    expect(reopenButton.getAttribute("aria-expanded")).toBe("false");
    expect(view.getByRole("button", { name: "Reopen tabs and representations" })).toBe(
      reopenButton,
    );
    fireEvent.click(reopenButton);
    fireEvent.click(view.getByRole("button", { name: "VM" }));
    expect(view.getByRole("heading", { name: "VM" })).toBeDefined();
    expect(view.queryByRole("button", { name: "Reopen tabs and representations" })).toBeNull();
  });
});
