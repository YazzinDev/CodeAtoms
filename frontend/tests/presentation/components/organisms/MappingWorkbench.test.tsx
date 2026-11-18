// @vitest-environment jsdom
import { EditorView } from "@codemirror/view";
import { act, cleanup, fireEvent, render, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MappingWorkbench } from "../../../../src/presentation/components/organisms/MappingWorkbench";
import { useVmHackMappings } from "../../../../src/presentation/hooks/useVmHackMappings";
import { stubResizeObserver } from "../../support/resizeObserver";

const STORAGE_KEY = "compiler-explorer.vm-hack-mappings";
const VM_PATTERN = "push constant {value}";
const HACK_DRAFT = "@{value}\nD=A";

function MappingWorkbenchHarness() {
  const mappingSettings = useVmHackMappings();
  return (
    <MappingWorkbench
      mappingDrafts={mappingSettings.mappingDrafts}
      approvedVmPatterns={mappingSettings.approvedVmPatterns}
      onMappingValidated={mappingSettings.recordMappingValidation}
      storageError={false}
      onClose={() => {}}
      onImportMappings={() => true}
      onRequestDeleteMappings={() => {}}
      onExportMappings={() => {}}
      onEditMapping={mappingSettings.setMappingDraft}
    />
  );
}

const completedCase = {
  name: "Push 7 onto the stack",
  passed: true,
  stopReason: "COMPLETED",
  expectedProgramCounter: 7,
  actualProgramCounter: 7,
  executedCycles: 7,
  ramChecks: [],
};
const successfulReport = {
  vmPattern: VM_PATTERN,
  passed: true,
  cases: [completedCase, { ...completedCase, name: "Push 0 onto the stack" }],
};

beforeEach(() => {
  localStorage.clear();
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
    expect(view.getByRole("option", { name: "push constant {value} Unapproved" })).toBeDefined();
    fireEvent.click(view.getByRole("option", { name: "push local {index} Empty" }));
    fireEvent.click(view.getByRole("option", { name: "push constant {value} Unapproved" }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });

    const restoredEditor = view.getByRole("textbox", {
      name: "Hack template for push constant {value}",
    });
    expect(EditorView.findFromDOM(restoredEditor)?.state.doc.toString()).toBe("@{value}\nD=A");
    expect(view.getByRole("option", { name: "push local {index} Empty" })).toBeDefined();
  });

  it("validates the selected draft and persists approval for the tested text", async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ [VM_PATTERN]: HACK_DRAFT }));
    const fetchValidation = vi.fn().mockResolvedValue(Response.json(successfulReport));
    vi.stubGlobal("fetch", fetchValidation);
    const view = render(<MappingWorkbenchHarness />);

    fireEvent.click(view.getByRole("button", { name: "Validate mapping" }));

    await view.findByText("Passed all 2 test cases.");
    expect(fetchValidation).toHaveBeenCalledWith(
      "/api/mappings/vm-hack/validate",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ mapping: { vm: VM_PATTERN, hack: ["@{value}", "D=A"] } }),
      }),
    );
    expect(view.getByRole("option", { name: `${VM_PATTERN} Approved` })).toBeDefined();
    view.unmount();

    const restored = render(<MappingWorkbenchHarness />);
    expect(restored.getByRole("option", { name: `${VM_PATTERN} Approved` })).toBeDefined();
  });

  it("shows the first RAM mismatch and leaves the draft unapproved", async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ [VM_PATTERN]: HACK_DRAFT }));
    const failedCase = {
      ...completedCase,
      passed: false,
      ramChecks: [
        { address: 0, initialValue: 256, expectedValue: 257, actualValue: 256, passed: false },
      ],
    };
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          Response.json({ vmPattern: VM_PATTERN, passed: false, cases: [failedCase] }),
        ),
    );
    const view = render(<MappingWorkbenchHarness />);
    const validationPanel = view.getByRole("region", { name: "Mapping validations" });

    fireEvent.click(within(validationPanel).getByRole("button", { name: "Validate mapping" }));

    const failureAlert = await within(validationPanel).findByRole("alert");
    expect(failureAlert.textContent).toBe(
      "Push 7 onto the stack. SP (RAM[0]) started at 256. Expected 257, got 256.",
    );
    expect(view.getByRole("option", { name: `${VM_PATTERN} Unapproved` })).toBeDefined();
  });

  it("discards a pending approval when the submitted draft is edited", async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ [VM_PATTERN]: HACK_DRAFT }));
    let finishValidation!: (validationResponse: Response) => void;
    const pendingValidation = new Promise<Response>((resolveValidation) => {
      finishValidation = resolveValidation;
    });
    const fetchValidation = vi.fn<typeof fetch>(() => pendingValidation);
    vi.stubGlobal("fetch", fetchValidation);
    const view = render(<MappingWorkbenchHarness />);
    const editor = view.getByRole("textbox", { name: `Hack template for ${VM_PATTERN}` });
    const codeMirror = EditorView.findFromDOM(editor);
    expect(codeMirror).not.toBeNull();

    fireEvent.click(view.getByRole("button", { name: "Validate mapping" }));
    act(() => {
      codeMirror!.dispatch({ changes: { from: 0, insert: "// edited\n" } });
    });
    await act(async () => {
      finishValidation(Response.json(successfulReport));
    });

    expect(fetchValidation.mock.calls[0][1]?.signal?.aborted).toBe(true);
    expect(view.getByRole("option", { name: `${VM_PATTERN} Unapproved` })).toBeDefined();
    expect(view.queryByText("Passed all 2 test cases.")).toBeNull();
  });

  it("validates each nonempty unapproved draft and reports the first failure", async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        [VM_PATTERN]: HACK_DRAFT,
        "push local {index}": " ",
        add: { hackText: "D=D+M", approvedHackText: "D=D+M" },
        sub: "D=D-M",
        or: "D=D|M",
      }),
    );
    const fetchValidation = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({ diagnostics: [{ message: "Invalid Hack instruction." }] }, { status: 422 }),
      )
      .mockResolvedValueOnce(
        Response.json({
          vmPattern: "sub",
          passed: false,
          cases: [
            { ...completedCase, passed: false, stopReason: "INVALID_PC", actualProgramCounter: 9 },
          ],
        }),
      )
      .mockResolvedValueOnce(Response.json({ ...successfulReport, vmPattern: "or" }));
    vi.stubGlobal("fetch", fetchValidation);
    const view = render(<MappingWorkbenchHarness />);

    fireEvent.click(view.getByRole("button", { name: "Validate All" }));

    await view.findByText("Validation finished. 1 passed, 2 failed.");
    expect(
      fetchValidation.mock.calls.map(([, request]) => JSON.parse(request.body).mapping.vm),
    ).toEqual([VM_PATTERN, "sub", "or"]);
    expect(view.getByRole("alert").textContent).toBe(
      `First failure for ${VM_PATTERN}. Invalid Hack instruction.`,
    );
    expect(view.getByRole("option", { name: "add Approved" })).toBeDefined();
    expect(view.getByRole("option", { name: "or Approved" })).toBeDefined();
    expect(view.getByRole("option", { name: "sub Unapproved" })).toBeDefined();
  });

  it("continues the batch when a draft changes and skips approval for the old text", async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ [VM_PATTERN]: HACK_DRAFT, sub: "D=D-M" }));
    let finishValidation!: (validationResponse: Response) => void;
    const pendingValidation = new Promise<Response>((resolveValidation) => {
      finishValidation = resolveValidation;
    });
    const fetchValidation = vi
      .fn()
      .mockReturnValueOnce(pendingValidation)
      .mockResolvedValueOnce(Response.json({ ...successfulReport, vmPattern: "sub" }));
    vi.stubGlobal("fetch", fetchValidation);
    const view = render(<MappingWorkbenchHarness />);
    const editor = view.getByRole("textbox", { name: `Hack template for ${VM_PATTERN}` });
    const codeMirror = EditorView.findFromDOM(editor);
    expect(codeMirror).not.toBeNull();

    fireEvent.click(view.getByRole("button", { name: "Validate All" }));
    expect(view.getByRole("status").textContent).toContain("0/2 checked");
    expect(
      (view.getByRole("button", { name: "Validate mapping" }) as HTMLButtonElement).disabled,
    ).toBe(true);
    act(() => {
      codeMirror!.dispatch({ changes: { from: 0, insert: "// edited\n" } });
    });
    fireEvent.click(view.getByRole("option", { name: "sub Unapproved" }));
    await act(async () => {
      finishValidation(Response.json(successfulReport));
    });

    await view.findByText("Validation finished. 1 passed, 0 failed. 1 skipped after editing.");
    expect(fetchValidation).toHaveBeenCalledTimes(2);
    expect(view.getByRole("option", { name: `${VM_PATTERN} Unapproved` })).toBeDefined();
    expect(view.getByRole("option", { name: "sub Approved" })).toBeDefined();
  });
});
