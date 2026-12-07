// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SelectionDropdown } from "../../../../../src/presentation/components/molecules/dropdown/selection/SelectionDropdown";
import { OptimizationSettingsDropdown } from "../../../../../src/presentation/components/molecules/OptimizationSettingsDropdown";
import { OptimizationRule } from "../../../../../src/domain/model/compilation/OptimizationStep";

afterEach(cleanup);

describe("Shared dropdown choices", () => {
  it("focuses the selected choice when opened and follows a later selection", () => {
    const choices = [
      { value: "classes", label: "Two classes" },
      { value: "array", label: "Array assignment" },
      { value: "folding", label: "Constant folding" },
    ] as const;
    const selectExample = vi.fn();
    const view = render(
      <SelectionDropdown
        inputId="example"
        accessibleLabel="Example"
        value="folding"
        choices={choices}
        onValueChange={selectExample}
      />,
    );
    const trigger = view.getByRole("button", { name: "Example" });
    fireEvent.click(trigger);
    expect(document.activeElement).toBe(view.getByRole("button", { name: "Constant folding" }));
    expect(selectExample).not.toHaveBeenCalled();
    fireEvent.keyDown(document.activeElement!, { key: "ArrowUp" });
    expect(document.activeElement).toBe(view.getByRole("button", { name: "Array assignment" }));
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    view.rerender(
      <SelectionDropdown
        inputId="example"
        accessibleLabel="Example"
        value="array"
        choices={choices}
        onValueChange={selectExample}
      />,
    );
    fireEvent.keyDown(trigger, { key: "ArrowDown" });
    expect(document.activeElement).toBe(view.getByRole("button", { name: "Array assignment" }));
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

  it("moves focus across choice groups and dismisses with Escape or an outside pointer", () => {
    // Arrange
    const view = render(
      <SelectionDropdown
        inputId="example"
        accessibleLabel="Example"
        value="classes"
        choices={[
          { value: "classes", label: "Two classes", group: "Jack" },
          { value: "hello", label: "Hello, world", group: "Pascal" },
        ]}
        onValueChange={vi.fn()}
      />,
    );
    const trigger = view.getByRole("button", { name: "Example" });

    // Act
    fireEvent.keyDown(trigger, { key: "ArrowDown" });
    fireEvent.keyDown(view.getByRole("button", { name: "Two classes" }), { key: "ArrowDown" });
    const focusedChoice = document.activeElement?.textContent;
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    const focusAfterEscape = document.activeElement;
    fireEvent.click(trigger);
    fireEvent.pointerDown(document.body);

    // Assert
    expect(focusedChoice).toBe("Hello, world");
    expect(focusAfterEscape).toBe(trigger);
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
  });

  it("toggles an optimization once from its label without compiling", () => {
    // Arrange
    const selectRules = vi.fn();
    const applyRules = vi.fn();
    const view = render(
      <OptimizationSettingsDropdown
        supportedOptimizations={[OptimizationRule.CONSTANT_FOLDING]}
        selectedOptimizationRules={[]}
        canApplyOptimizationRules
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
