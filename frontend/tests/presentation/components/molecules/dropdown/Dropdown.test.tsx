// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SelectionDropdown } from "../../../../../src/presentation/components/molecules/dropdown/SelectionDropdown";
import { OptimizationSettingsDropdown } from "../../../../../src/presentation/components/molecules/OptimizationSettingsDropdown";

afterEach(cleanup);

describe("Shared dropdown choices", () => {
  it("focuses the selected choice when opened and follows a later selection", () => {
    const choices = [
      { value: "all", label: "All Stages" },
      { value: "frontend", label: "Frontend" },
      { value: "backend", label: "Backend" },
    ] as const;
    const selectPreset = vi.fn();
    const view = render(
      <SelectionDropdown
        inputId="preset"
        accessibleLabel="Preset"
        value="backend"
        choices={choices}
        onValueChange={selectPreset}
      />,
    );
    const trigger = view.getByRole("button", { name: "Preset" });
    fireEvent.click(trigger);
    expect(document.activeElement).toBe(view.getByRole("button", { name: "Backend" }));
    expect(selectPreset).not.toHaveBeenCalled();
    fireEvent.keyDown(document.activeElement!, { key: "ArrowUp" });
    expect(document.activeElement).toBe(view.getByRole("button", { name: "Frontend" }));
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    view.rerender(
      <SelectionDropdown
        inputId="preset"
        accessibleLabel="Preset"
        value="frontend"
        choices={choices}
        onValueChange={selectPreset}
      />,
    );
    fireEvent.keyDown(trigger, { key: "ArrowDown" });
    expect(document.activeElement).toBe(view.getByRole("button", { name: "Frontend" }));
  });

  it("shows a placeholder only on the trigger and selects a complete choice row", () => {
    // Arrange
    const selectExample = vi.fn();
    const view = render(
      <SelectionDropdown
        inputId="example"
        accessibleLabel="Open example"
        value="custom"
        placeholder="Choose example"
        choices={[
          { value: "array", label: "Array assignment" },
          { value: "folding", label: "Constant folding" },
        ]}
        onValueChange={selectExample}
      />,
    );
    const trigger = view.getByRole("button", { name: "Open example" });

    // Act
    fireEvent.click(trigger);
    expect(document.activeElement).toBe(view.getByRole("button", { name: "Array assignment" }));
    const exampleChoices = view.getByRole("group", { name: "Open example" });
    const choiceLabels = Array.from(exampleChoices.querySelectorAll("button")).map(
      (choiceButton) => choiceButton.textContent,
    );
    fireEvent.click(view.getByRole("button", { name: "Array assignment" }));

    // Assert
    expect(trigger.textContent).toBe("Choose example");
    expect(choiceLabels).toEqual(["Array assignment", "Constant folding"]);
    expect(selectExample).toHaveBeenCalledExactlyOnceWith("array");
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(trigger);
  });

  it("moves focus between choices and dismisses with Escape or an outside pointer", () => {
    // Arrange
    const view = render(
      <SelectionDropdown
        inputId="preset"
        accessibleLabel="Preset"
        value="all"
        choices={[
          { value: "all", label: "All Stages" },
          { value: "frontend", label: "Frontend" },
        ]}
        onValueChange={vi.fn()}
      />,
    );
    const trigger = view.getByRole("button", { name: "Preset" });

    // Act
    fireEvent.keyDown(trigger, { key: "ArrowDown" });
    fireEvent.keyDown(view.getByRole("button", { name: "All Stages" }), { key: "ArrowDown" });
    const focusedChoice = document.activeElement?.textContent;
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    const focusAfterEscape = document.activeElement;
    fireEvent.click(trigger);
    fireEvent.pointerDown(document.body);

    // Assert
    expect(focusedChoice).toBe("Frontend");
    expect(focusAfterEscape).toBe(trigger);
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
  });

  it("toggles an optimization once from its label without compiling", () => {
    // Arrange
    const selectRules = vi.fn();
    const applyRules = vi.fn();
    const view = render(
      <OptimizationSettingsDropdown
        selectedOptimizationRules={[]}
        currentSourceCount={1}
        isBusy={false}
        onSelectOptimizationRules={selectRules}
        onApplyOptimizationRules={applyRules}
      />,
    );
    fireEvent.click(view.getByRole("button", { name: "Toggle optimizations" }));

    // Act
    fireEvent.click(view.getByText("Constant Folding"));

    // Assert
    expect(selectRules).toHaveBeenCalledExactlyOnceWith(["CONSTANT_FOLDING"]);
    expect(applyRules).not.toHaveBeenCalled();
    expect(
      view.getByRole("button", { name: "Toggle optimizations" }).getAttribute("aria-expanded"),
    ).toBe("true");
  });
});
