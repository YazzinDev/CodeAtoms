// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ExplorerHeader } from "../../../../src/presentation/components/organisms/ExplorerHeader";
import { Button } from "../../../../src/presentation/components/atoms/Button";
import { PIPELINE_PRESETS } from "../../../../src/application/services/PipelinePresetService";
import { stubResizeObserver } from "../../support/resizeObserver";

let headerWidth: number;
let expandedHeaderWidth: number;
let notifyResize: () => void;

beforeEach(() => {
  headerWidth = 500;
  expandedHeaderWidth = 960;
  notifyResize = stubResizeObserver();
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (
    this: HTMLElement,
  ) {
    const isMeasurementHeader = this.classList.contains("compiler-explorer__header--measurement");
    const exampleLabel = this.querySelector("[data-desktop-label]")?.textContent;
    const measuredWidth = isMeasurementHeader
      ? expandedHeaderWidth + (exampleLabel === "Array assignment" ? 120 : 0)
      : headerWidth;
    return {
      x: 0,
      y: 0,
      top: 0,
      left: 0,
      right: measuredWidth,
      bottom: 50,
      width: measuredWidth,
      height: 50,
      toJSON: () => ({}),
    };
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function renderHeader() {
  const selectExample = vi.fn();
  const headerProps = {
    fileActions: <Button>Open JACK files</Button>,
    compilationStatus: <Button>Cancel</Button>,
    selectedExampleKey: "example" as const,
    activePresetKey: "all" as const,
    pipelinePresets: PIPELINE_PRESETS,
    onSelectExample: selectExample,
    onSelectPipelinePreset: vi.fn(),
  };
  const view = render(<ExplorerHeader {...headerProps} />);
  return { ...view, selectExample, headerProps };
}

describe("Compact explorer header", () => {
  it("keeps controls behind a named burger button and cancellation outside it", () => {
    const view = renderHeader();
    const menu = view.getByRole("button", { name: "Header menu" });
    expect(menu.getAttribute("aria-expanded")).toBe("false");
    expect(view.queryByRole("button", { name: "Examples" })).toBeNull();
    expect(view.getByRole("button", { name: "Cancel" })).toBeDefined();

    fireEvent.click(menu);

    expect(menu.getAttribute("aria-expanded")).toBe("true");
    expect(view.getByText("Examples")).toBeDefined();
    expect(view.getByText("Presets")).toBeDefined();
    expect(view.getByRole("button", { name: "Open JACK files" })).toBeDefined();
  });

  it("closes the inner choices before closing the burger and restores focus", () => {
    const view = renderHeader();
    const menu = view.getByRole("button", { name: "Header menu" });
    fireEvent.click(menu);
    const examples = view.getByRole("button", { name: "Examples" });
    examples.focus();
    fireEvent.click(examples);
    expect(document.activeElement).toBe(examples);
    fireEvent.keyDown(view.getByRole("button", { name: "Two classes" }), { key: "Escape" });

    expect(examples.getAttribute("aria-expanded")).toBe("false");
    expect(menu.getAttribute("aria-expanded")).toBe("true");
    expect(document.activeElement).toBe(examples);
    fireEvent.keyDown(examples, { key: "Escape" });
    expect(menu.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(menu);
  });

  it("keeps expanded sections open when focusing another section and selects an example", () => {
    const view = renderHeader();
    fireEvent.click(view.getByRole("button", { name: "Header menu" }));
    const examples = view.getByRole("button", { name: "Examples" });
    fireEvent.click(examples);
    const presets = view.getByRole("button", { name: "Presets" });
    fireEvent.blur(examples, { relatedTarget: presets });
    fireEvent.pointerDown(presets);
    fireEvent.click(presets);
    expect(examples.getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(view.getByRole("button", { name: "Constant folding" }));
    expect(view.selectExample).toHaveBeenCalledExactlyOnceWith("demo-folding");
    expect(document.activeElement).toBe(examples);
  });

  it("shows desktop controls after resizing even when the burger was closed", () => {
    const view = renderHeader();
    act(() => {
      headerWidth = 1000;
      notifyResize();
    });
    expect(view.queryByRole("button", { name: "Header menu" })).toBeNull();
    expect(view.getByRole("button", { name: "Open example" })).toBeDefined();
    expect(view.container.querySelector(".ui-dropdown--inline")).toBeNull();
  });

  it("uses the burger as soon as the full header no longer fits on one line", () => {
    headerWidth = expandedHeaderWidth;
    const view = renderHeader();
    expect(view.queryByRole("button", { name: "Header menu" })).toBeNull();

    act(() => {
      headerWidth = expandedHeaderWidth - 1;
      notifyResize();
    });
    expect(view.getByRole("button", { name: "Header menu" })).toBeDefined();

    act(() => {
      headerWidth = expandedHeaderWidth;
      notifyResize();
    });
    expect(view.queryByRole("button", { name: "Header menu" })).toBeNull();
  });

  it("remeasures changed example labels while the menu is closed", async () => {
    headerWidth = 1000;
    const view = renderHeader();
    expect(view.queryByRole("button", { name: "Header menu" })).toBeNull();

    view.rerender(<ExplorerHeader {...view.headerProps} selectedExampleKey="demo-array" />);
    await waitFor(() => {
      expect(view.getByRole("button", { name: "Header menu" })).toBeDefined();
    });

    view.rerender(<ExplorerHeader {...view.headerProps} />);
    await waitFor(() => {
      expect(view.queryByRole("button", { name: "Header menu" })).toBeNull();
    });
  });

  it("preserves focused controls and expanded sections while measuring a resize", () => {
    const view = renderHeader();
    fireEvent.click(view.getByRole("button", { name: "Header menu" }));
    const examples = view.getByRole("button", { name: "Examples" });
    fireEvent.click(examples);
    const exampleChoice = view.getByRole("button", { name: "Two classes" });
    exampleChoice.focus();

    act(() => {
      headerWidth = 800;
      notifyResize();
    });

    expect(examples.getAttribute("aria-expanded")).toBe("true");
    expect(document.activeElement).toBe(exampleChoice);
    expect(view.getAllByRole("button", { name: "Open JACK files" })).toHaveLength(1);
  });
});
