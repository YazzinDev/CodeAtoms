// @vitest-environment jsdom
import { createElement, forwardRef } from "react";
import type { ReactCodeMirrorProps, ReactCodeMirrorRef } from "@uiw/react-codemirror";
import { cleanup, fireEvent, render, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { demoTrace } from "../../../../src/infrastructure/demo/demoTrace";
import { CompilerExplorerPage } from "../../../../src/presentation/components/pages/CompilerExplorerPage";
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

  it("offers preset-hidden stages for individual restoration", () => {
    // Arrange
    const view = render(<CompilerExplorerPage trace={demoTrace} />);
    fireEvent.click(view.getByRole("button", { name: "Select preset" }));
    fireEvent.click(view.getByRole("button", { name: /Backend/ }));

    // Act
    fireEvent.click(view.getByRole("button", { name: "Reopen tabs and representations" }));
    fireEvent.click(view.getByRole("button", { name: "Jack" }));

    // Assert
    expect(
      view.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent),
    ).toEqual(["Jack", "VM", "Hack", "Binary"]);
  });
});
