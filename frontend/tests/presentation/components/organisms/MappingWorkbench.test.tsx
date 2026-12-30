// @vitest-environment jsdom
import { workspaceAdapters } from "../../support/workspaceAdapters";
import { EditorView } from "@codemirror/view";
import { act, cleanup, fireEvent, render, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MappingWorkbench } from "../../../../src/presentation/components/organisms/MappingWorkbench";
import { useVmHackMappings } from "../../../../src/presentation/hooks/useVmHackMappings";
import { stubShowModal } from "../../support/dialog";
import { stubResizeObserver } from "../../support/resizeObserver";

const VM_PATTERN = "push constant {value}";
const HACK_DRAFT = "@{value}\nD=A";

function MappingWorkbenchHarness() {
  const mappings = useVmHackMappings(workspaceAdapters.mappingDraftRepository);
  return (
    <MappingWorkbench
      {...mappings.editor}
      mappingValidator={workspaceAdapters.mappingValidator}
      mappingFileService={workspaceAdapters.mappingFileService}
      onClose={() => {}}
    />
  );
}

async function renderWorkbench() {
  let view!: ReturnType<typeof render>;
  await act(async () => {
    view = render(<MappingWorkbenchHarness />);
  });
  return view;
}

const completedCase = {
  name: "Push 7 onto the stack",
  passed: true,
  stopReason: "COMPLETED",
  expectedProgramCounter: 7,
  actualProgramCounter: 7,
  executedCycles: 7,
  ramChecks: [
    { address: 0, initialValue: 256, expectedValue: 257, actualValue: 257, passed: true },
  ],
};
const successfulReport = {
  vmPattern: VM_PATTERN,
  passed: true,
  cases: [completedCase, { ...completedCase, name: "Push 0 onto the stack" }],
};

beforeEach(async () => {
  await workspaceAdapters.mappingDraftRepository.clear();
  stubResizeObserver();
  Object.defineProperty(Range.prototype, "getClientRects", { configurable: true, value: () => [] });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(Range.prototype, "getClientRects");
});

describe("Mapping editor", () => {
  it("keeps the confirmation and drafts available to retry a failed deletion", async () => {
    stubShowModal();
    const repository = workspaceAdapters.mappingDraftRepository;
    await repository.save({ add: { hackText: "D=M", approvedHackText: null } });
    vi.spyOn(repository, "clear").mockRejectedValueOnce(new Error("Storage unavailable"));
    const view = await renderWorkbench();
    fireEvent.click(view.getByRole("button", { name: "Delete mappings" }));
    const dialog = view.getByRole("dialog", { name: "Delete mappings?" });

    await act(async () => {
      fireEvent.click(within(dialog).getByRole("button", { name: "Confirm delete" }));
    });

    expect(within(dialog).getByRole("alert").textContent).toBe(
      "Mappings could not be deleted from this browser.",
    );
    expect(view.getByRole("option", { name: "add Unapproved" })).toBeDefined();

    await act(async () => {
      fireEvent.click(within(dialog).getByRole("button", { name: "Confirm delete" }));
    });

    expect(view.queryByRole("dialog")).toBeNull();
    expect(view.getByRole("option", { name: "add Empty" })).toBeDefined();
  });

  it("labels the command list with its heading without a separate landmark or instructions", async () => {
    const view = await renderWorkbench();
    const heading = view.getByRole("heading", { name: "Mappings" });
    const mappingList = view.getByRole("listbox", { name: "Mappings", description: "" });

    expect(mappingList.getAttribute("aria-labelledby")).toBe(heading.id);
    expect(view.queryByRole("complementary", { name: "Mappings" })).toBeNull();
  });

  it("lists all mappings under the command groups in introduction order", async () => {
    const view = await renderWorkbench();
    const mappingList = within(view.getByRole("listbox", { name: "Mappings" }));
    const expectedGroups: ReadonlyArray<readonly [string, readonly string[]]> = [
      ["Arithmetic", ["add", "sub", "neg"]],
      ["Logic", ["and", "or", "not", "eq", "lt", "gt"]],
      [
        "Memory Access",
        [
          "push constant {value}",
          "push local {index}",
          "push argument {index}",
          "push this {index}",
          "push that {index}",
          "push temp {index}",
          "push pointer 0",
          "push pointer 1",
          "push static {index}",
          "pop local {index}",
          "pop argument {index}",
          "pop this {index}",
          "pop that {index}",
          "pop temp {index}",
          "pop pointer 0",
          "pop pointer 1",
          "pop static {index}",
        ],
      ],
      ["Control Flow", ["label {label}", "goto {label}", "if-goto {label}"]],
      ["Function Calls", ["function {name} {count}", "call {name} {count}", "return"]],
    ];

    expect(mappingList.getAllByRole("group")).toEqual(
      expectedGroups.map(([label]) => mappingList.getByRole("group", { name: label })),
    );
    for (const [label, commands] of expectedGroups) {
      const group = within(mappingList.getByRole("group", { name: label }));
      expect(group.getByText(label)).toBeDefined();
      expect(group.getAllByRole("option")).toEqual(
        commands.map((command) => group.getByRole("option", { name: `${command} Empty` })),
      );
    }
    expect(mappingList.getAllByRole("option")).toHaveLength(32);
  });

  it("moves selection across group labels with the same mouse and arrow controls", async () => {
    const view = await renderWorkbench();
    const mappingList = view.getByRole("listbox", { name: "Mappings" });

    function expectSelectedMapping(vmPattern: string): void {
      const selectedOption = within(mappingList).getByRole("option", {
        selected: true,
        name: `${vmPattern} Empty`,
      });
      expect(mappingList.getAttribute("aria-activedescendant")).toBe(selectedOption.id);
      expect(view.getByRole("textbox", { name: `Hack template for ${vmPattern}` })).toBeDefined();
    }

    expectSelectedMapping("add");
    fireEvent.click(within(mappingList).getByText("Logic"));
    expectSelectedMapping("add");

    fireEvent.click(within(mappingList).getByRole("option", { name: "neg Empty" }));
    expect(document.activeElement).toBe(mappingList);
    expectSelectedMapping("neg");
    fireEvent.keyDown(mappingList, { key: "ArrowDown" });
    expectSelectedMapping("and");
    fireEvent.keyDown(mappingList, { key: "ArrowUp" });
    expectSelectedMapping("neg");

    fireEvent.click(within(mappingList).getByRole("option", { name: "add Empty" }));
    fireEvent.keyDown(mappingList, { key: "ArrowLeft" });
    expectSelectedMapping("add");
    fireEvent.click(within(mappingList).getByRole("option", { name: "return Empty" }));
    fireEvent.keyDown(mappingList, { key: "ArrowRight" });
    expectSelectedMapping("return");
  });

  it("keeps the selected mapping in place when Space is pressed", async () => {
    const view = await renderWorkbench();
    const mappingList = view.getByRole("listbox", { name: "Mappings" });
    const mapping = within(mappingList).getByRole("option", { name: `${VM_PATTERN} Empty` });
    fireEvent.click(mapping);
    const spaceKey = new KeyboardEvent("keydown", { key: " ", bubbles: true, cancelable: true });

    fireEvent(mappingList, spaceKey);

    expect(spaceKey.defaultPrevented).toBe(true);
    expect(mapping.getAttribute("aria-selected")).toBe("true");
  });

  it("keeps a draft visible after switching away and back while CodeMirror is typing", async () => {
    const view = await renderWorkbench();
    fireEvent.click(view.getByRole("option", { name: `${VM_PATTERN} Empty` }));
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
    await workspaceAdapters.mappingDraftRepository.save({
      [VM_PATTERN]: { hackText: HACK_DRAFT, approvedHackText: null },
    });
    const fetchValidation = vi.fn().mockResolvedValue(Response.json(successfulReport));
    vi.stubGlobal("fetch", fetchValidation);
    const view = await renderWorkbench();

    fireEvent.click(view.getByRole("option", { name: `${VM_PATTERN} Unapproved` }));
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
    const approvedValidateButton = view.getByRole("button", {
      name: "Validate mapping",
    });
    expect(approvedValidateButton.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(approvedValidateButton);
    expect(fetchValidation).toHaveBeenCalledTimes(1);
    view.unmount();

    const restored = await renderWorkbench();
    fireEvent.click(restored.getByRole("option", { name: `${VM_PATTERN} Approved` }));
    const restoredValidateButton = restored.getByRole("button", {
      name: "Validate mapping",
    });
    expect(restoredValidateButton.getAttribute("aria-disabled")).toBe("true");

    const restoredEditor = restored.getByRole("textbox", {
      name: `Hack template for ${VM_PATTERN}`,
    });
    const codeMirror = EditorView.findFromDOM(restoredEditor);
    expect(codeMirror).not.toBeNull();
    act(() => {
      codeMirror!.dispatch({ changes: { from: 0, insert: "// edited\n" } });
    });
    expect(restoredValidateButton.getAttribute("aria-disabled")).toBe("false");
  });

  it("leaves a draft unapproved when the server sends a string instead of a boolean", async () => {
    await workspaceAdapters.mappingDraftRepository.save({
      [VM_PATTERN]: { hackText: HACK_DRAFT, approvedHackText: null },
    });
    const report = { ...successfulReport, passed: "false" };
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(report)));
    const view = await renderWorkbench();

    fireEvent.click(view.getByRole("option", { name: `${VM_PATTERN} Unapproved` }));
    fireEvent.click(view.getByRole("button", { name: "Validate mapping" }));

    const failure = await view.findByRole("alert");
    expect(failure.textContent).toContain("invalid mapping validation report");
    expect(view.getByRole("option", { name: `${VM_PATTERN} Unapproved` })).toBeDefined();
  });

  it("shows the first RAM mismatch and leaves the draft unapproved", async () => {
    await workspaceAdapters.mappingDraftRepository.save({
      [VM_PATTERN]: { hackText: HACK_DRAFT, approvedHackText: null },
    });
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
    const view = await renderWorkbench();
    const validationPanel = view.getByRole("region", { name: "Mapping validations" });

    fireEvent.click(view.getByRole("option", { name: `${VM_PATTERN} Unapproved` }));
    fireEvent.click(within(validationPanel).getByRole("button", { name: "Validate mapping" }));

    const failureAlert = await within(validationPanel).findByRole("alert");
    expect(within(validationPanel).getByText("Testcase: Push 7 onto the stack")).toBeDefined();
    const ramComparison = within(failureAlert).getByRole("table", {
      name: "RAM values for SP (RAM[0])",
    });
    expect(
      within(ramComparison)
        .getAllByRole("columnheader")
        .map((heading) => heading.textContent),
    ).toEqual(["Address", "Initial", "Expected", "Actual"]);
    expect(within(ramComparison).getAllByRole("row")).toHaveLength(2);
    expect(within(ramComparison).getByRole("rowheader", { name: "SP (RAM[0])" })).toBeDefined();
    expect(
      within(ramComparison)
        .getAllByRole("cell")
        .map((cell) => cell.textContent),
    ).toEqual(["256", "257", "256"]);
    expect(view.getByRole("option", { name: `${VM_PATTERN} Unapproved` })).toBeDefined();
  });

  it("shows the program counter message when the CPU leaves the test path", async () => {
    await workspaceAdapters.mappingDraftRepository.save({
      [VM_PATTERN]: { hackText: HACK_DRAFT, approvedHackText: null },
    });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        Response.json({
          vmPattern: VM_PATTERN,
          passed: false,
          cases: [
            { ...completedCase, passed: false, stopReason: "INVALID_PC", actualProgramCounter: 9 },
          ],
        }),
      ),
    );
    const view = await renderWorkbench();

    fireEvent.click(view.getByRole("option", { name: `${VM_PATTERN} Unapproved` }));
    fireEvent.click(view.getByRole("button", { name: "Validate mapping" }));

    const failureAlert = await view.findByRole("alert");
    expect(failureAlert.textContent).toBe(
      "Push 7 onto the stack. The CPU reached PC 9, outside the test path. Expected it to finish at PC 7.",
    );
    expect(within(failureAlert).queryByRole("table")).toBeNull();
  });

  it("discards a pending approval when the submitted draft is edited", async () => {
    await workspaceAdapters.mappingDraftRepository.save({
      [VM_PATTERN]: { hackText: HACK_DRAFT, approvedHackText: null },
    });
    let finishValidation!: (validationResponse: Response) => void;
    const pendingValidation = new Promise<Response>((resolveValidation) => {
      finishValidation = resolveValidation;
    });
    const fetchValidation = vi.fn<typeof fetch>(() => pendingValidation);
    vi.stubGlobal("fetch", fetchValidation);
    const view = await renderWorkbench();
    fireEvent.click(view.getByRole("option", { name: `${VM_PATTERN} Unapproved` }));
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
    await workspaceAdapters.mappingDraftRepository.save({
      [VM_PATTERN]: { hackText: HACK_DRAFT, approvedHackText: null },
      "push local {index}": { hackText: " ", approvedHackText: null },
      add: { hackText: "D=D+M", approvedHackText: "D=D+M" },
      sub: { hackText: "D=D-M", approvedHackText: null },
      or: { hackText: "D=D|M", approvedHackText: null },
    });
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
    const view = await renderWorkbench();

    fireEvent.click(view.getByRole("button", { name: "Validate All" }));

    await view.findByText("Validation finished. 1 passed, 2 failed.");
    expect(
      fetchValidation.mock.calls.map(([, request]) => JSON.parse(request.body).mapping.vm),
    ).toEqual([VM_PATTERN, "sub", "or"]);
    const failureAlert = view.getByRole("alert");
    expect(
      within(view.getByRole("region", { name: "Mapping validations" })).getByText(
        `First failure for ${VM_PATTERN}.`,
      ),
    ).toBeDefined();
    expect(within(failureAlert).getByText("Invalid Hack instruction.")).toBeDefined();
    expect(within(failureAlert).queryByRole("table")).toBeNull();
    expect(view.getByRole("option", { name: "add Approved" })).toBeDefined();
    expect(view.getByRole("option", { name: "or Approved" })).toBeDefined();
    expect(view.getByRole("option", { name: "sub Unapproved" })).toBeDefined();
  });

  it("continues the batch when a draft changes and skips approval for the old text", async () => {
    await workspaceAdapters.mappingDraftRepository.save({
      [VM_PATTERN]: { hackText: HACK_DRAFT, approvedHackText: null },
      sub: { hackText: "D=D-M", approvedHackText: null },
    });
    let finishValidation!: (validationResponse: Response) => void;
    const pendingValidation = new Promise<Response>((resolveValidation) => {
      finishValidation = resolveValidation;
    });
    const fetchValidation = vi
      .fn()
      .mockReturnValueOnce(pendingValidation)
      .mockResolvedValueOnce(Response.json({ ...successfulReport, vmPattern: "sub" }));
    vi.stubGlobal("fetch", fetchValidation);
    const view = await renderWorkbench();
    fireEvent.click(view.getByRole("option", { name: `${VM_PATTERN} Unapproved` }));
    const editor = view.getByRole("textbox", { name: `Hack template for ${VM_PATTERN}` });
    const codeMirror = EditorView.findFromDOM(editor);
    expect(codeMirror).not.toBeNull();

    fireEvent.click(view.getByRole("button", { name: "Validate All" }));
    expect(view.getByRole("status").textContent).toContain("0/2 checked");
    expect(
      view.getByRole("button", { name: "Validate mapping" }).getAttribute("aria-disabled"),
    ).toBe("true");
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
