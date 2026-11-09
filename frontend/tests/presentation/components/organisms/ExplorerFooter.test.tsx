// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ExplorerFooter } from "../../../../src/presentation/components/organisms/ExplorerFooter";

afterEach(cleanup);

describe("compact footer", () => {
  it("opens and closes with its toggle, outside clicks, and Escape", () => {
    const view = render(<ExplorerFooter showOptimizationChanges={false} />);
    const toggle = view.getByRole("button", { name: "Show keyboard controls and legend" });
    const panel = view.container.querySelector(".compiler-explorer__footer-content")!;
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(panel.getAttribute("data-expanded")).toBe("true");
    fireEvent.pointerDown(document.body);
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(toggle);
    fireEvent.keyDown(toggle, { key: "Escape" });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(toggle);
    fireEvent.click(toggle);
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
  });
});
