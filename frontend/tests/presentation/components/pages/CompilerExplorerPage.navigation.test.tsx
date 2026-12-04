// @vitest-environment jsdom
import { memo, type ComponentProps } from "react";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CompilerExplorerPage } from "../../../../src/presentation/components/pages/CompilerExplorerPage";
import * as traceFocusService from "../../../../src/application/services/TraceFocusService";
import * as sourceFocus from "../../../../src/presentation/codemirror/highlighting/sourceFileFocusExtension";
import type { RepresentationPanel } from "../../../../src/presentation/components/organisms/representation-panel/RepresentationPanel";
import {
  bootstrapFixtureFragments,
  bootstrapTrace,
  optimizationStatesTrace,
  osFixtureFragments,
  osModuleTrace,
} from "../../../fixtures/live-compilation/compilationTraces";
import { stubResizeObserver } from "../../support/resizeObserver";

vi.mock(
  import("../../../../src/presentation/components/organisms/representation-panel/RepresentationPanel"),
  () => ({
    RepresentationPanel: memo((props: ComponentProps<typeof RepresentationPanel>) => (
      <section
        hidden={props.hidden}
        aria-label={props.representation.displayName}
        data-source-focus={props.sourceFileDecorations !== undefined}
      >
        {props.representation.fragments
          .filter((fragment) =>
            [
              ...Object.values(osFixtureFragments),
              ...Object.values(bootstrapFixtureFragments),
            ].some((fragmentId) => fragmentId === fragment.id),
          )
          .map((fragment) => (
            <button
              key={fragment.id}
              aria-label={`Select ${fragment.id}`}
              aria-pressed={props.selectedRelatedFragments.directFragmentIds.has(fragment.id)}
              onClick={(clickEvent) => {
                clickEvent.stopPropagation();
                props.onFragmentClick(fragment.id, props.representation.id);
              }}
            />
          ))}
      </section>
    )),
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
  it("prepares source focus only for tabs that contain shared output", () => {
    const trace = osModuleTrace();
    const traceWithUnsharedSourceTab = {
      ...trace,
      representations: trace.representations.map((representation) =>
        representation.sources.length > 1
          ? { ...representation, sources: ["Other.jack", "Extra"] }
          : representation,
      ),
    };
    const focusCalculation = vi.spyOn(traceFocusService, "resolveRepresentationFragments");

    render(<CompilerExplorerPage trace={traceWithUnsharedSourceTab} />);

    expect(focusCalculation).toHaveBeenCalledTimes(2);
    expect(
      focusCalculation.mock.calls.flatMap(([representations]) =>
        representations.flatMap((representation) => representation.sources),
      ),
    ).not.toContain("Helper.jack");
  });

  it("prepares both shared text outputs for both files before switching tabs", () => {
    const prepareDecorations = vi.spyOn(sourceFocus, "buildSourceFileDecorations");
    const view = render(<CompilerExplorerPage trace={osModuleTrace()} />);
    expect(view.getByLabelText("Hack").getAttribute("data-source-focus")).toBe("true");
    expect(prepareDecorations).toHaveBeenCalledTimes(4);
    fireEvent.click(view.getByRole("tab", { name: "Other.jack" }));
    fireEvent.click(view.getByRole("tab", { name: "Helper.jack" }));
    expect(prepareDecorations).toHaveBeenCalledTimes(4);
  });

  it("focuses a representation with multiple sources with a producer-defined name", () => {
    const trace = osModuleTrace();
    const customTrace = {
      ...trace,
      representations: trace.representations.map((representation) =>
        representation.id === "HACK"
          ? { ...representation, displayName: "CUSTOM_OUTPUT" }
          : representation,
      ),
    };

    const view = render(<CompilerExplorerPage trace={customTrace} />);

    expect(view.getByLabelText("CUSTOM_OUTPUT").getAttribute("data-source-focus")).toBe("true");
    expect(view.getByRole("region", { name: "Jack" }).getAttribute("data-source-focus")).toBe(
      "false",
    );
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

    expect(view.getByLabelText("Hack").getAttribute("data-source-focus")).toBe("false");
  });
});

describe("Machine fragment tab navigation", () => {
  it.each([
    {
      trace: osModuleTrace,
      tabs: ["Helper.jack", "Other.jack"],
      fragmentId: osFixtureFragments.libraryHack,
    },
    {
      trace: osModuleTrace,
      tabs: ["Helper.jack", "Other.jack"],
      fragmentId: osFixtureFragments.libraryBinary,
    },
    {
      trace: bootstrapTrace,
      tabs: ["Main.jack", "Sys.jack"],
      fragmentId: bootstrapFixtureFragments.stackHack,
    },
    {
      trace: bootstrapTrace,
      tabs: ["Main.jack", "Sys.jack"],
      fragmentId: bootstrapFixtureFragments.stackBinary,
    },
  ])(
    "keeps the active file and selects unowned fragment $fragmentId",
    ({ trace, tabs, fragmentId }) => {
      // Arrange
      const view = render(<CompilerExplorerPage trace={trace()} />);
      const activeTab = view.getByRole("tab", { name: tabs[1] });
      fireEvent.click(activeTab);

      // Act
      const fragmentButton = view.getByRole("button", { name: `Select ${fragmentId}` });
      fireEvent.click(fragmentButton);

      // Assert
      expect(activeTab.getAttribute("aria-selected")).toBe("true");
      expect(fragmentButton.getAttribute("aria-pressed")).toBe("true");
      expect(view.getAllByRole("tab").map((tab) => tab.textContent)).toEqual(tabs);
    },
  );

  it.each([
    { fragmentId: osFixtureFragments.callerHack, announcement: "A. Direct match." },
    {
      fragmentId: osFixtureFragments.callerBinary,
      announcement: "000000000000000. Direct match.",
    },
  ])(
    "reopens the owning source tab and preserves the selected fragment $fragmentId",
    ({ fragmentId, announcement }) => {
      // Arrange
      const view = render(<CompilerExplorerPage trace={osModuleTrace()} />);
      fireEvent.click(view.getByRole("button", { name: "Close Helper.jack tab" }));
      expect(view.getByRole("tab", { name: "Other.jack" }).getAttribute("aria-selected")).toBe(
        "true",
      );
      expect(document.activeElement).toBe(view.getByRole("tab", { name: "Other.jack" }));

      // Act
      fireEvent.click(view.getByRole("button", { name: `Select ${fragmentId}` }));

      // Assert
      expect(view.getByRole("tab", { name: "Helper.jack" }).getAttribute("aria-selected")).toBe(
        "true",
      );
      expect(
        view.getByRole("button", { name: `Select ${fragmentId}` }).getAttribute("aria-pressed"),
      ).toBe("true");
      const liveRegion = view.container.querySelector('main > [aria-live="polite"]');
      expect(liveRegion?.textContent).toBe(announcement);
    },
  );

  it("focuses and keeps the active neighbor when closing an inactive tab", () => {
    const view = render(<CompilerExplorerPage trace={osModuleTrace()} />);
    fireEvent.click(view.getByRole("button", { name: "Close Other.jack tab" }));
    const helperTab = view.getByRole("tab", { name: "Helper.jack" });
    expect(helperTab.getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(helperTab);
  });

  it("keeps the active tab when closing a different tab", () => {
    const view = render(<CompilerExplorerPage trace={optimizationStatesTrace()} />);
    fireEvent.click(view.getByRole("button", { name: "Close Optimizations: Main.jack tab" }));
    const mainTab = view.getByRole("tab", { name: "Main.jack" });
    expect(mainTab.getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(mainTab);
    expect(view.queryByRole("tab", { name: "Optimizations: Main.jack" })).toBeNull();
  });
});
