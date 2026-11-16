// @vitest-environment jsdom
import { EditorView } from "@codemirror/view";
import { useState } from "react";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MappingWorkbench } from "../../../../src/presentation/components/organisms/MappingWorkbench";
import { stubResizeObserver } from "../../support/resizeObserver";

function MappingWorkbenchHarness() {
  const [mappingDrafts, setMappingDrafts] = useState<Readonly<Record<string, string>>>({});
  return (
    <MappingWorkbench
      mappingDrafts={mappingDrafts}
      approvedVmPatterns={new Set()}
      storageError={false}
      onClose={() => {}}
      onImportMappings={() => true}
      onRequestDeleteMappings={() => {}}
      onExportMappings={() => {}}
      onEditMapping={(vmPattern, hackText) =>
        setMappingDrafts((previousDrafts) => ({
          ...previousDrafts,
          [vmPattern]: hackText,
        }))
      }
    />
  );
}

beforeEach(() => {
  stubResizeObserver();
  Object.defineProperty(Range.prototype, "getClientRects", { configurable: true, value: () => [] });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(Range.prototype, "getClientRects");
});

describe("Mapping editor", () => {
  it("keeps the selected mapping in place when Space is pressed", () => {
    const view = render(<MappingWorkbenchHarness />);
    const mappingList = view.getByRole("listbox", { name: "VM commands" });
    const spaceKey = new KeyboardEvent("keydown", { key: " ", bubbles: true, cancelable: true });

    fireEvent(mappingList, spaceKey);

    expect(spaceKey.defaultPrevented).toBe(true);
    expect(
      view
        .getByRole("option", { name: "push constant {value} Empty" })
        .getAttribute("aria-selected"),
    ).toBe("true");
  });

  it("keeps a draft visible after switching away and back while CodeMirror is typing", async () => {
    const view = render(<MappingWorkbenchHarness />);
    const firstEditor = view.getByRole("textbox", {
      name: "Hack template for push constant {value}",
    });
    const codeMirror = EditorView.findFromDOM(firstEditor);
    expect(codeMirror).not.toBeNull();

    vi.useFakeTimers();
    act(() => {
      codeMirror!.dispatch({ changes: { from: 0, insert: "@{value}\nD=A" } });
    });
    expect(view.getByRole("option", { name: "push constant {value} Untested" })).toBeDefined();
    fireEvent.click(view.getByRole("option", { name: "push local {index} Empty" }));
    fireEvent.click(view.getByRole("option", { name: "push constant {value} Untested" }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });

    const restoredEditor = view.getByRole("textbox", {
      name: "Hack template for push constant {value}",
    });
    expect(EditorView.findFromDOM(restoredEditor)?.state.doc.toString()).toBe("@{value}\nD=A");
    expect(view.getByRole("option", { name: "push local {index} Empty" })).toBeDefined();
  });
});
