// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RepresentationPanels } from "../../../../../src/presentation/components/organisms/representation-panel/RepresentationPanels";
import { stubResizeObserver } from "../../../support/resizeObserver";

const choices = [
  { value: "jack", label: "JACK" },
  { value: "ast", label: "AST" },
  { value: "vm", label: "VM" },
];
let notifyResize: () => void;
beforeEach(() => {
  notifyResize = stubResizeObserver();
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: true })),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderPanels() {
  const view = render(
    <RepresentationPanels label="Workbench" choices={choices}>
      {choices.map((choice) => (
        <section key={choice.value}>{choice.label}</section>
      ))}
    </RepresentationPanels>,
  );
  const panels = view.container.querySelector<HTMLDivElement>(".representation-panels")!;
  Object.defineProperties(panels, {
    clientWidth: { configurable: true, value: 300 },
    scrollWidth: { configurable: true, value: 916 },
  });
  Array.from(panels.children).forEach((panel, panelIndex) =>
    Object.defineProperty(panel, "offsetLeft", { value: panelIndex * 308 }),
  );
  const scrollTo = vi.fn((options: ScrollToOptions) => {
    panels.scrollLeft = Math.min(options.left ?? 0, panels.scrollWidth - panels.clientWidth);
    fireEvent.scroll(panels);
  });
  Object.defineProperty(panels, "scrollTo", { value: scrollTo });
  act(notifyResize);
  return { ...view, panels, scrollTo };
}

describe("Representation panel navigation", () => {
  it("switches to adjacent representations with Alt and page keys", () => {
    const view = renderPanels();
    const selection = view.getByRole("button", { name: "Show representation" });
    fireEvent.keyDown(document.body, { key: "PageDown", altKey: true });
    expect(selection.textContent).toBe("AST");
    expect(view.scrollTo).toHaveBeenLastCalledWith({ left: 308, behavior: "instant" });
    fireEvent.keyDown(document.body, { key: "PageDown", altKey: true, repeat: true });
    expect(selection.textContent).toBe("AST");
    fireEvent.keyDown(document.body, { key: "PageDown", altKey: true });
    expect(selection.textContent).toBe("VM");
    fireEvent.keyDown(document.body, { key: "PageUp", altKey: true });
    expect(selection.textContent).toBe("AST");
    expect(view.scrollTo).toHaveBeenLastCalledWith({ left: 308, behavior: "instant" });
  });

  it("leaves page keys to the focused representation", () => {
    const view = renderPanels();
    const tree = document.createElement("div");
    tree.className = "representation-tree-viewport";
    tree.tabIndex = 0;
    view.panels.firstElementChild!.append(tree);
    tree.focus();
    fireEvent.keyDown(tree, { key: "PageDown", altKey: true });
    expect(view.getByRole("button", { name: "Show representation" }).textContent).toBe("JACK");
    expect(view.scrollTo).not.toHaveBeenCalled();
  });
  it("keeps navigation clicks from reaching document selection clearing", () => {
    const view = renderPanels();
    const clearFragmentSelection = vi.fn();
    document.addEventListener("click", clearFragmentSelection);

    try {
      fireEvent.click(view.getByRole("button", { name: "Next representation" }));
      expect(view.getByRole("button", { name: "Show representation" }).textContent).toBe("AST");
      expect(clearFragmentSelection).not.toHaveBeenCalled();

      fireEvent.click(view.getByRole("button", { name: "Previous representation" }));
      expect(view.getByRole("button", { name: "Show representation" }).textContent).toBe("JACK");
      expect(clearFragmentSelection).not.toHaveBeenCalled();

      fireEvent.click(view.getByRole("button", { name: "Show representation" }));
      expect(clearFragmentSelection).not.toHaveBeenCalled();
      fireEvent.click(view.getByRole("button", { name: "VM" }));
      expect(view.getByRole("button", { name: "Show representation" }).textContent).toBe("VM");
      expect(clearFragmentSelection).not.toHaveBeenCalled();

      fireEvent.click(view.panels);
      expect(clearFragmentSelection).toHaveBeenCalledOnce();
    } finally {
      document.removeEventListener("click", clearFragmentSelection);
    }
  });

  it("selects adjacent stages even when their scroll positions share the row's limit", () => {
    const view = renderPanels();
    Object.defineProperty(view.panels, "clientWidth", { value: 800 });
    act(notifyResize);
    const selection = view.getByRole("button", { name: "Show representation" });
    const next = view.getByRole("button", { name: "Next representation" });
    const previous = view.getByRole("button", { name: "Previous representation" });

    fireEvent.click(next);
    fireEvent(view.panels, new Event("scrollend"));
    expect(selection.textContent).toBe("AST");
    expect(view.panels.scrollLeft).toBe(116);
    expect((next as HTMLButtonElement).disabled).toBe(false);

    fireEvent.click(next);
    expect(selection.textContent).toBe("VM");
    expect(view.panels.scrollLeft).toBe(116);
    fireEvent.click(previous);
    expect(selection.textContent).toBe("AST");
    expect(view.panels.scrollLeft).toBe(116);
    act(notifyResize);
    expect(selection.textContent).toBe("AST");
    fireEvent.click(previous);
    expect(selection.textContent).toBe("JACK");
    expect(view.panels.scrollLeft).toBe(0);
  });

  it("keeps the requested stage selected during animation and follows later manual scrolling", () => {
    const view = renderPanels();
    fireEvent.click(view.getByRole("button", { name: "Show representation" }));
    fireEvent.click(view.getByRole("button", { name: "VM" }));
    view.panels.scrollLeft = 308;
    fireEvent.scroll(view.panels);
    expect(view.getByRole("button", { name: "Show representation" }).textContent).toBe("VM");
    fireEvent.wheel(view.panels);
    fireEvent.scroll(view.panels);
    expect(view.getByRole("button", { name: "Show representation" }).textContent).toBe("AST");
  });

  it("moves between readable panels and reflects the selected stage", () => {
    const view = renderPanels();
    expect(
      (view.getByRole("button", { name: "Previous representation" }) as HTMLButtonElement).disabled,
    ).toBe(true);
    fireEvent.click(view.getByRole("button", { name: "Next representation" }));
    expect(view.scrollTo).toHaveBeenCalledWith({ left: 308, behavior: "instant" });
    expect(view.getByRole("button", { name: "Show representation" }).textContent).toBe("AST");
    fireEvent.click(view.getByRole("button", { name: "Show representation" }));
    fireEvent.click(view.getByRole("button", { name: "VM" }));
    expect(view.scrollTo).toHaveBeenLastCalledWith({ left: 616, behavior: "instant" });
    expect(
      (view.getByRole("button", { name: "Next representation" }) as HTMLButtonElement).disabled,
    ).toBe(true);
  });

  it("follows manual scrolling and hides navigation when every panel fits", () => {
    const view = renderPanels();
    view.panels.scrollLeft = 308;
    fireEvent.scroll(view.panels);
    expect(view.getByRole("button", { name: "Show representation" }).textContent).toBe("AST");
    Object.defineProperty(view.panels, "clientWidth", { value: 916 });
    act(notifyResize);
    expect(view.queryByRole("group", { name: "Representations" })).toBeNull();
  });
});
