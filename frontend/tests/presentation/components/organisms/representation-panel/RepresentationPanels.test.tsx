// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RepresentationPanels } from "../../../../../src/presentation/components/organisms/representation-panel/RepresentationPanels";
import { stubResizeObserver } from "../../../support/resizeObserver";

import { RepresentationPanel } from "../../../../../src/presentation/components/organisms/representation-panel/RepresentationPanel";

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

function renderPanels(onHideRepresentation?: (representationId: string) => void) {
  const view = render(
    <RepresentationPanels label="Workbench" choices={choices}>
      {(choice, hidden) => (
        <RepresentationPanel
          key={choice.value}
          hidden={hidden}
          onHideRepresentation={onHideRepresentation}
          representation={{
            id: choice.value,
            displayName: choice.label,
            sources: [],
            fragments: [],
            content: { root: { fragmentId: "root", label: "Root", children: [] } },
          }}
          fragmentById={new Map()}
          labelByFragmentId={new Map()}
          childrenByFragmentId={new Map()}
          parentByFragmentId={new Map()}
          selectedRelatedFragments={{
            directFragmentIds: new Set(),
            contextualFragmentIds: new Set(),
          }}
          previewDirectFragmentIds={new Set()}
          previewContextualFragmentIds={new Set()}
          keyboardPreviewFragmentId={null}
          onFragmentClick={vi.fn()}
          onFragmentHover={vi.fn()}
          onFragmentKeyboardPreview={vi.fn()}
        />
      )}
    </RepresentationPanels>,
  );
  const panels = view.container.querySelector<HTMLDivElement>(".representation-panels")!;
  Object.defineProperties(panels, {
    clientWidth: { configurable: true, value: 300 },
    scrollWidth: { configurable: true, value: 916 },
  });
  panels
    .querySelectorAll(":scope > section")
    .forEach((panel, panelIndex) =>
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
  it("keeps one keyboard stop per representation", () => {
    const view = renderPanels(vi.fn());
    expect(view.getAllByRole("application").map((viewer) => viewer.tabIndex)).toEqual([0, 0, 0]);
    expect(
      view.getAllByRole("button", { name: /^Hide / }).map((button) => button.tabIndex),
    ).toEqual([-1, -1, -1]);
  });

  it("offers close buttons only when representations can be hidden", () => {
    const view = renderPanels();
    expect(view.queryByRole("button", { name: /^Hide .* panel$/ })).toBeNull();
    expect(view.getAllByRole("heading", { level: 2 })).toHaveLength(choices.length);
  });

  it("labels each viewer with the heading beside its close button", () => {
    const view = renderPanels(vi.fn());
    for (const choice of choices) {
      const viewer = view.getByRole("region", { name: choice.label });
      const heading = view.getByRole("heading", { name: choice.label, level: 2 });
      const closeButton = view.getByRole("button", { name: `Hide ${choice.label} panel` });
      expect(viewer.getAttribute("aria-labelledby")).toBe(heading.id);
      expect(heading.closest("header")?.contains(closeButton)).toBe(true);
    }
  });

  it("focuses an adjacent viewer and preserves fragment selection when hiding a panel", () => {
    const onHideRepresentation = vi.fn();
    const clearFragmentSelection = vi.fn();
    const view = renderPanels(onHideRepresentation);
    document.addEventListener("click", clearFragmentSelection);
    try {
      fireEvent.click(view.getByRole("button", { name: "Hide AST panel" }));
      expect(document.activeElement).toBe(view.getByRole("application", { name: "VM" }));
      fireEvent.click(view.getByRole("button", { name: "Hide VM panel" }));
      expect(document.activeElement).toBe(view.getByRole("application", { name: "AST" }));
      expect(onHideRepresentation.mock.calls).toEqual([["ast"], ["vm"]]);
      expect(clearFragmentSelection).not.toHaveBeenCalled();
    } finally {
      document.removeEventListener("click", clearFragmentSelection);
    }
  });

  it("switches to adjacent representations with Alt and page keys", () => {
    const view = renderPanels();
    const selection = view.getByTitle("Show representation");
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
    const representation = view.getByRole("application", { name: "JACK" });
    representation.focus();
    fireEvent.keyDown(representation, { key: "PageDown", altKey: true });
    expect(view.getByRole("button", { name: "JACK" }).title).toBe("Show representation");
    expect(view.scrollTo).not.toHaveBeenCalled();
  });

  it("leaves page keys to an open dialog while it has focus", () => {
    const view = renderPanels();
    const modal = render(
      <dialog open aria-label="Compilation error">
        <button type="button">Dismiss</button>
      </dialog>,
    );
    const dismissButton = modal.getByRole("button", { name: "Dismiss" });
    dismissButton.focus();

    fireEvent.keyDown(dismissButton, { key: "PageDown", altKey: true });

    expect(view.getByRole("button", { name: "JACK" }).title).toBe("Show representation");
    expect(view.scrollTo).not.toHaveBeenCalled();
  });

  it("keeps navigation clicks from reaching document selection clearing", () => {
    const view = renderPanels();
    const clearFragmentSelection = vi.fn();
    document.addEventListener("click", clearFragmentSelection);

    try {
      fireEvent.click(view.getByRole("button", { name: "Next representation" }));
      expect(view.getByRole("button", { name: "AST" }).title).toBe("Show representation");
      expect(clearFragmentSelection).not.toHaveBeenCalled();

      fireEvent.click(view.getByRole("button", { name: "Previous representation" }));
      expect(view.getByRole("button", { name: "JACK" }).title).toBe("Show representation");
      expect(clearFragmentSelection).not.toHaveBeenCalled();

      fireEvent.click(view.getByTitle("Show representation"));
      expect(clearFragmentSelection).not.toHaveBeenCalled();
      fireEvent.click(view.getByRole("button", { name: "VM" }));
      expect(view.getByRole("button", { name: "VM" }).title).toBe("Show representation");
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
    const selection = view.getByTitle("Show representation");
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
    fireEvent.click(view.getByTitle("Show representation"));
    fireEvent.click(view.getByRole("button", { name: "VM" }));
    view.panels.scrollLeft = 308;
    fireEvent.scroll(view.panels);
    expect(view.getByRole("button", { name: "VM" }).title).toBe("Show representation");
    fireEvent.wheel(view.panels);
    fireEvent.scroll(view.panels);
    expect(view.getByRole("button", { name: "AST" }).title).toBe("Show representation");
  });

  it("moves between readable panels and reflects the selected stage", () => {
    const view = renderPanels();
    expect(
      (view.getByRole("button", { name: "Previous representation" }) as HTMLButtonElement).disabled,
    ).toBe(true);
    fireEvent.click(view.getByRole("button", { name: "Next representation" }));
    expect(view.scrollTo).toHaveBeenCalledWith({ left: 308, behavior: "instant" });
    expect(view.getByRole("button", { name: "AST" }).title).toBe("Show representation");
    fireEvent.click(view.getByTitle("Show representation"));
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
    expect(view.getByRole("button", { name: "AST" }).title).toBe("Show representation");
    Object.defineProperty(view.panels, "clientWidth", { value: 916 });
    act(notifyResize);
    expect(view.queryByRole("group", { name: "Representations" })).toBeNull();
  });
});
