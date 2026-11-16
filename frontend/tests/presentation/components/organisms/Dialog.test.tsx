// @vitest-environment jsdom
import { cleanup, fireEvent, render, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Button } from "../../../../src/presentation/components/atoms/Button";
import { Dialog } from "../../../../src/presentation/components/organisms/Dialog";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("Dialog", () => {
  it("opens a labelled modal with supplied content and actions and reports native closing", () => {
    // Arrange
    Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
      configurable: true,
      value: function (this: HTMLDialogElement) {
        this.setAttribute("open", "");
      },
    });
    const onClose = vi.fn();
    const onConfirm = vi.fn();
    const view = render(
      <Dialog labelledBy="example-title" onClose={onClose}>
        <h2 id="example-title">Example dialog</h2>
        <p>Example content</p>
        <Button onClick={onConfirm}>Confirm</Button>
      </Dialog>,
    );
    const dialog = view.getByRole("dialog", { name: "Example dialog" });

    // Act and assert
    expect(within(dialog).getByText("Example content")).toBeDefined();
    fireEvent.click(within(dialog).getByRole("button", { name: "Confirm" }));
    expect(onConfirm).toHaveBeenCalledOnce();
    fireEvent(dialog, new Event("close"));
    expect(onClose).toHaveBeenCalledOnce();
  });
});
