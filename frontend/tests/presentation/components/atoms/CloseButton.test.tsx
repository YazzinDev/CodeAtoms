// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CloseButton } from "../../../../src/presentation/components/atoms/CloseButton";

afterEach(cleanup);

describe("Close button", () => {
  it("leaves click propagation to its caller", () => {
    // Arrange
    const closeView = vi.fn();
    const handleParentClick = vi.fn();
    const view = render(
      <div onClick={handleParentClick}>
        <CloseButton label="Close details" onClose={closeView} />
      </div>,
    );

    // Act
    fireEvent.click(view.getByRole("button", { name: "Close details" }));

    // Assert
    expect(closeView).toHaveBeenCalledOnce();
    expect(handleParentClick).toHaveBeenCalledOnce();
  });
});
