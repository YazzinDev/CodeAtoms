// @vitest-environment jsdom
import type { ComponentProps } from "react";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CompilerExplorerPage } from "../../../../src/presentation/components/pages/CompilerExplorerPage";
import * as traceFocusService from "../../../../src/application/services/TraceFocusService";
import type { RepresentationPanel } from "../../../../src/presentation/components/organisms/representation-panel/RepresentationPanel";
import {
  optimizationStatesTrace,
  osModuleTrace,
} from "../../../fixtures/live-compilation/compilationTraces";
import { stubResizeObserver } from "../../support/resizeObserver";

vi.mock(
  import("../../../../src/presentation/components/organisms/representation-panel/RepresentationPanel"),
  () => ({
    RepresentationPanel: (props: ComponentProps<typeof RepresentationPanel>) => (
      <section
        aria-label={props.representation.stage}
        data-source-focus={props.sourceFileFragments !== undefined}
      >
        {props.representation.fragments
          .filter((fragment) => ["H_78", "B_1798"].includes(fragment.id))
          .map((fragment) => (
            <button
              key={fragment.id}
              aria-label={`Select ${fragment.id}`}
              aria-pressed={props.selectedDirectFragmentIds.has(fragment.id)}
              onClick={(clickEvent) => {
                clickEvent.stopPropagation();
                props.onFragmentClick(fragment.id, props.representation.id);
              }}
            />
          ))}
      </section>
    ),
  }),
);

beforeEach(() => {
  stubResizeObserver();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Source focus", () => {
  it("skips focus calculation when the active tab has no shared representation", () => {
    const trace = osModuleTrace();
    const traceWithUnsharedSourceTab = {
      ...trace,
      representations: trace.representations.map((representation) =>
        representation.sources.length > 1
          ? { ...representation, sources: ["Math (OS)", "Other"] }
          : representation,
      ),
    };
    const focusCalculation = vi.spyOn(traceFocusService, "resolveRepresentationFragments");

    render(<CompilerExplorerPage trace={traceWithUnsharedSourceTab} />);

    expect(focusCalculation).not.toHaveBeenCalled();
  });

  it("calculates focus when the active tab has a shared representation", () => {
    const focusCalculation = vi.spyOn(traceFocusService, "resolveRepresentationFragments");

    const view = render(<CompilerExplorerPage trace={osModuleTrace()} />);

    expect(focusCalculation).toHaveBeenCalled();
    expect(view.getByLabelText("HACK").getAttribute("data-source-focus")).toBe("true");
  });

  it("focuses a representation with multiple sources even for an unknown stage", () => {
    const trace = osModuleTrace();
    const customTrace = {
      ...trace,
      representations: trace.representations.map((representation) =>
        representation.id === "HACK"
          ? { ...representation, stage: "CUSTOM_OUTPUT" }
          : representation,
      ),
    };

    const view = render(<CompilerExplorerPage trace={customTrace} />);

    expect(view.getByLabelText("CUSTOM_OUTPUT").getAttribute("data-source-focus")).toBe("true");
    expect(view.getByLabelText("JACK").getAttribute("data-source-focus")).toBe("false");
  });

  it("does not focus a representation with only one source", () => {
    const trace = osModuleTrace();
    const singleSourceTrace = {
      ...trace,
      representations: trace.representations.map((representation) =>
        representation.id === "HACK"
          ? { ...representation, sources: ["Helper.jack"] }
          : representation,
      ),
    };

    const view = render(<CompilerExplorerPage trace={singleSourceTrace} />);

    expect(view.getByLabelText("HACK").getAttribute("data-source-focus")).toBe("false");
  });
});

describe("Machine fragment tab navigation", () => {
  it.each(["H_78", "B_1798"])(
    "reopens the owning source tab and preserves the selected fragment %s",
    (fragmentId) => {
      // Arrange
      const view = render(<CompilerExplorerPage trace={osModuleTrace()} />);
      fireEvent.click(view.getByRole("button", { name: "Close Helper.jack tab" }));
      expect(view.getByRole("tab", { name: "Math (OS)" }).getAttribute("aria-selected")).toBe(
        "true",
      );
      expect(document.activeElement).toBe(view.getByRole("tab", { name: "Math (OS)" }));

      // Act
      fireEvent.click(view.getByRole("button", { name: `Select ${fragmentId}` }));

      // Assert
      expect(view.getByRole("tab", { name: "Helper.jack" }).getAttribute("aria-selected")).toBe(
        "true",
      );
      expect(
        view.getByRole("button", { name: `Select ${fragmentId}` }).getAttribute("aria-pressed"),
      ).toBe("true");
      const announcement = view.container.querySelector('main > [aria-live="polite"]');
      expect(announcement?.textContent).toContain("selected.");
      expect(announcement?.textContent).toContain("directly related");
      expect(announcement?.textContent).toContain("contextually related");
    },
  );

  it("focuses and keeps the active neighbor when closing an inactive tab", () => {
    const view = render(<CompilerExplorerPage trace={osModuleTrace()} />);
    fireEvent.click(view.getByRole("button", { name: "Close Math (OS) tab" }));
    const helperTab = view.getByRole("tab", { name: "Helper.jack" });
    expect(helperTab.getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(helperTab);
  });

  it("keeps the active tab and preset when closing a different tab", () => {
    const view = render(<CompilerExplorerPage trace={optimizationStatesTrace()} />);
    const preset = view.getByRole("button", { name: "Select preset" });
    fireEvent.click(preset);
    fireEvent.click(view.getByRole("button", { name: "Backend (VM → BINARY)" }));
    fireEvent.click(view.getByRole("button", { name: "Close Optimizations: Main.jack tab" }));
    const mainTab = view.getByRole("tab", { name: "Main.jack" });
    expect(mainTab.getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(mainTab);
    expect(preset.textContent).toContain("Backend");
    expect(view.queryByRole("tab", { name: "Optimizations: Main.jack" })).toBeNull();
  });

  it("resets the preset when closing a tab opens a different neighbor", () => {
    const view = render(<CompilerExplorerPage trace={osModuleTrace()} />);
    const preset = view.getByRole("button", { name: "Select preset" });
    fireEvent.click(preset);
    fireEvent.click(view.getByRole("button", { name: "Backend (VM → BINARY)" }));
    expect(preset.textContent).toContain("Backend");
    fireEvent.click(view.getByRole("button", { name: "Close Helper.jack tab" }));
    expect(preset.textContent).toContain("All Stages");
    expect(document.activeElement).toBe(view.getByRole("tab", { name: "Math (OS)" }));
  });
});
