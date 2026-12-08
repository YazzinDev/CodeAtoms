// @vitest-environment jsdom
import { workspaceAdapters } from "../../support/workspaceAdapters";
import { createElement, forwardRef } from "react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { ReactCodeMirrorProps, ReactCodeMirrorRef } from "@uiw/react-codemirror";
import { act, cleanup, fireEvent, render, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SavedWorkspace } from "../../../../src/application/model/SavedWorkspace";
import { VM_HACK_PATTERNS } from "../../../../src/application/model/VmHackMapping";
import type { WorkspaceRepository } from "../../../../src/application/ports/WorkspaceRepository";
import { CompilationWorkspace } from "../../../../src/presentation/components/pages/CompilationWorkspace";
import { stubShowModal } from "../../support/dialog";
import { stubResizeObserver } from "../../support/resizeObserver";

vi.mock(import("@uiw/react-codemirror"), async (importOriginal) => ({
  ...(await importOriginal()),
  default: forwardRef<ReactCodeMirrorRef, ReactCodeMirrorProps>(
    ({ value, onChange, editable }, _ref) =>
      editable === false || !onChange
        ? createElement("pre", null, value)
        : createElement("textarea", {
            "aria-label": "Hack template editor",
            value,
            onChange: (event: React.ChangeEvent<HTMLTextAreaElement>) =>
              onChange(event.target.value, {} as never),
          }),
  ),
}));

beforeEach(async () => {
  await workspaceAdapters.mappingDraftRepository.clear();
  stubShowModal();
  stubResizeObserver();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Compiler selection", () => {
  it("changes source controls while retaining the displayed trace and Jack settings", async () => {
    const repository: WorkspaceRepository = {
      loadWorkspace: async () => ({ workspace: null }),
      saveWorkspace: async () => {},
    };
    let view!: ReturnType<typeof render>;
    await act(async () => {
      view = render(<CompilationWorkspace {...workspaceAdapters} repository={repository} />);
    });
    const header = view.getByRole("heading", { name: "Compiler Explorer" }).closest("header")!;
    expect(
      within(header)
        .getAllByRole("button")
        .map((button) => button.getAttribute("aria-label") ?? button.textContent),
    ).toEqual([
      "Open files",
      "Select compiler",
      "Toggle optimizations",
      "Mappings",
      "Open example",
    ]);
    expect(
      view.getByRole("button", { name: "Select compiler" }).querySelector("[data-desktop-label]")
        ?.textContent,
    ).toBe("Compiler: Jack");
    expect(
      view.getByRole("button", { name: "Open example" }).querySelector("[data-desktop-label]")
        ?.textContent,
    ).toBe("Example: Add one");
    expect((view.getByRole("button", { name: "Mappings" }) as HTMLButtonElement).disabled).toBe(
      false,
    );
    const workbench = view.getByRole("region", { name: "Compiler Pipeline Workbench" });
    const originalHeadings = within(workbench)
      .getAllByRole("heading")
      .map((heading) => heading.textContent);
    expect(originalHeadings).toEqual(["Jack", "AST", "VM"]);
    expect(view.getByRole("tab", { name: "AddOne.jack" })).toBeDefined();
    fireEvent.click(view.getByRole("button", { name: "Toggle optimizations" }));
    fireEvent.click(view.getByLabelText("Constant Folding"));
    fireEvent.click(view.getByRole("button", { name: "Select compiler" }));
    expect(view.getByText("Select compiler")).toBeDefined();

    fireEvent.click(view.getByRole("button", { name: "Pascal" }));

    expect(view.queryByRole("button", { name: "Toggle optimizations" })).toBeNull();
    expect(view.queryByRole("button", { name: "Mappings" })).toBeNull();
    expect(
      view.getByRole("button", { name: "Select compiler" }).querySelector("[data-desktop-label]")
        ?.textContent,
    ).toBe("Compiler: Pascal");
    const pascalInput = view.getByLabelText("Open Pascal file") as HTMLInputElement;
    expect(pascalInput.accept).toBe(".pas");
    expect(pascalInput.multiple).toBe(false);
    expect(
      within(workbench)
        .getAllByRole("heading")
        .map((heading) => heading.textContent),
    ).toEqual(originalHeadings);

    fireEvent.click(view.getByRole("button", { name: "Select compiler" }));
    fireEvent.click(view.getByRole("button", { name: "Jack" }));
    fireEvent.click(view.getByRole("button", { name: "Toggle optimizations" }));
    expect((view.getByLabelText("Constant Folding") as HTMLInputElement).checked).toBe(true);
    const jackInput = view.getByLabelText("Open JACK files") as HTMLInputElement;
    expect(jackInput.accept).toBe(".jack");
    expect(jackInput.multiple).toBe(true);
  });

  it("opens a precompiled Pascal example from the language groups", async () => {
    const repository: WorkspaceRepository = {
      loadWorkspace: async () => ({ workspace: null }),
      saveWorkspace: async () => {},
    };
    const fetchRequest = vi.fn();
    vi.stubGlobal("fetch", fetchRequest);
    let view!: ReturnType<typeof render>;
    await act(async () => {
      view = render(<CompilationWorkspace {...workspaceAdapters} repository={repository} />);
    });

    fireEvent.click(view.getByRole("button", { name: "Open example" }));
    const jack = within(view.getByRole("group", { name: "Jack" }));
    const pascal = within(view.getByRole("group", { name: "Pascal" }));
    expect(jack.getAllByRole("button").map((button) => button.textContent)).toEqual([
      "Add one",
      "Sum in a loop",
      "Array assignment",
      "Two classes",
      "Optimization steps",
    ]);
    expect(pascal.getAllByRole("button").map((button) => button.textContent)).toEqual([
      "Hello, world",
      "Sum in a loop",
      "Function call",
      "Type conversion",
    ]);
    fireEvent.click(pascal.getByRole("button", { name: "Hello, world" }));

    expect(view.getByRole("tab", { name: "Hello.pas" })).toBeDefined();
    expect(view.getByLabelText("Open Pascal file")).toBeDefined();
    expect(
      view.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent),
    ).toEqual(["Pascal", "Parse Tree", "Jasmin"]);
    expect(view.queryByRole("button", { name: "Recompile" })).toBeNull();
    expect(fetchRequest).not.toHaveBeenCalled();
  });

  it("removes the machine views when a saved example loses a mapping approval", async () => {
    let savedWorkspace: SavedWorkspace | null = null;
    const repository: WorkspaceRepository = {
      loadWorkspace: async () => ({ workspace: savedWorkspace }),
      saveWorkspace: async (workspace) => {
        savedWorkspace = workspace;
      },
    };
    const approvedDrafts = Object.fromEntries(
      VM_HACK_PATTERNS.map((pattern) => [pattern, { hackText: "D=A", approvedHackText: "D=A" }]),
    );
    await workspaceAdapters.mappingDraftRepository.save(approvedDrafts);
    let view!: ReturnType<typeof render>;
    await act(async () => {
      view = render(<CompilationWorkspace {...workspaceAdapters} repository={repository} />);
    });
    fireEvent.click(view.getByRole("button", { name: "Open example" }));
    await act(async () => fireEvent.click(view.getByRole("button", { name: "Array assignment" })));
    expect(view.getByRole("heading", { name: "Hack" })).toBeDefined();
    expect(view.getByRole("heading", { name: "Binary" })).toBeDefined();

    fireEvent.click(view.getByRole("button", { name: "Mappings" }));
    fireEvent.change(view.getByLabelText("Hack template editor"), { target: { value: "D=M" } });
    fireEvent.click(view.getByRole("button", { name: "Back to compiler" }));

    expect(view.queryByRole("button", { name: "Hide Hack panel" })).toBeNull();
    expect(view.queryByRole("button", { name: "Hide Binary panel" })).toBeNull();
    view.unmount();
    await act(async () => {
      view = render(<CompilationWorkspace {...workspaceAdapters} repository={repository} />);
    });
    expect(view.getByRole("tab", { name: "Update.jack" })).toBeDefined();
    expect(view.queryByRole("heading", { name: "Hack" })).toBeNull();
    expect(view.queryByRole("heading", { name: "Binary" })).toBeNull();
  });

  it("retains untested mapping drafts without sending them with JACK compilations", async () => {
    const repository: WorkspaceRepository = {
      loadWorkspace: async () => ({ workspace: null }),
      saveWorkspace: async () => {},
    };
    const fetchRequest = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          diagnostics: [{ code: "INVALID_MAPPING", message: "Invalid mapping" }],
        }),
        { status: 422 },
      ),
    );
    vi.stubGlobal("fetch", fetchRequest);
    let view!: ReturnType<typeof render>;
    await act(async () => {
      view = render(<CompilationWorkspace {...workspaceAdapters} repository={repository} />);
    });
    fireEvent.click(view.getByRole("button", { name: "Mappings" }));
    const mappingList = view.getByRole("listbox", { name: "VM commands" });
    expect(view.getByRole("heading", { name: "Hack template for add" })).toBeDefined();
    fireEvent.click(view.getByRole("option", { name: "push constant {value} Empty" }));
    fireEvent.keyDown(mappingList, { key: "ArrowDown" });
    expect(
      view.getByRole("option", { name: "push local {index} Empty" }).getAttribute("aria-selected"),
    ).toBe("true");
    fireEvent.keyDown(mappingList, { key: "ArrowUp" });
    expect(
      view
        .getByRole("option", { name: "push constant {value} Empty" })
        .getAttribute("aria-selected"),
    ).toBe("true");
    fireEvent.change(view.getByLabelText("Hack template editor"), {
      target: { value: "@{value}\nD=A" },
    });
    fireEvent.click(view.getByRole("option", { name: "add Empty" }));
    fireEvent.change(view.getByLabelText("Hack template editor"), { target: { value: "D=M" } });
    fireEvent.click(view.getByRole("button", { name: "Back to compiler" }));
    expect(view.getByRole("region", { name: "Compiler Pipeline Workbench" })).toBeDefined();
    const sourceFile = new File(["class Main {}"], "Main.jack");
    Object.defineProperty(sourceFile, "text", { value: async () => "class Main {}" });
    await act(async () => {
      fireEvent.change(view.getByLabelText("Open JACK files"), { target: { files: [sourceFile] } });
    });
    const requestBody = JSON.parse(fetchRequest.mock.calls[0][1].body);
    expect(requestBody.mappings).toEqual([]);
    view.unmount();
    await act(async () => {
      view = render(<CompilationWorkspace {...workspaceAdapters} repository={repository} />);
    });
    fireEvent.click(view.getByRole("button", { name: "Mappings" }));
    fireEvent.click(view.getByRole("option", { name: "push constant {value} Unapproved" }));
    expect((view.getByLabelText("Hack template editor") as HTMLTextAreaElement).value).toBe(
      "@{value}\nD=A",
    );
  });

  it("sends only approved mappings and removes approval after an edit", async () => {
    const repository: WorkspaceRepository = {
      loadWorkspace: async () => ({ workspace: null }),
      saveWorkspace: async () => {},
    };
    await workspaceAdapters.mappingDraftRepository.save({
      "push constant {value}": { hackText: "@{value}\nD=A", approvedHackText: "@{value}\nD=A" },
      add: { hackText: "D=M", approvedHackText: null },
      sub: { hackText: "D=A", approvedHackText: "D=M" },
    });
    const fetchRequest = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          diagnostics: [{ code: "INVALID_SOURCE", message: "Invalid source." }],
        }),
        { status: 400 },
      ),
    );
    vi.stubGlobal("fetch", fetchRequest);
    let view!: ReturnType<typeof render>;
    await act(async () => {
      view = render(<CompilationWorkspace {...workspaceAdapters} repository={repository} />);
    });
    fireEvent.click(view.getByRole("button", { name: "Mappings" }));
    expect(view.getByRole("option", { name: "push constant {value} Approved" })).toBeDefined();
    expect(view.getByRole("option", { name: "add Unapproved" })).toBeDefined();
    expect(view.getByRole("option", { name: "sub Unapproved" })).toBeDefined();
    fireEvent.click(view.getByRole("button", { name: "Back to compiler" }));
    const sourceFile = new File(["class Main {}"], "Main.jack");
    Object.defineProperty(sourceFile, "text", { value: async () => "class Main {}" });
    const compileSource = async () =>
      act(async () => {
        fireEvent.change(view.getByLabelText("Open JACK files"), {
          target: { files: [sourceFile] },
        });
      });
    await compileSource();
    expect(JSON.parse(fetchRequest.mock.calls[0][1].body).mappings).toEqual([
      { vm: "push constant {value}", hack: ["@{value}", "D=A"] },
    ]);
    fireEvent(view.getByRole("dialog", { name: "Compilation error" }), new Event("close"));
    fireEvent.click(view.getByRole("button", { name: "Mappings" }));
    fireEvent.click(view.getByRole("option", { name: "push constant {value} Approved" }));
    fireEvent.change(view.getByLabelText("Hack template editor"), {
      target: { value: "@{value}\nD=M" },
    });
    expect(view.getByRole("option", { name: "push constant {value} Unapproved" })).toBeDefined();
    fireEvent.change(view.getByLabelText("Hack template editor"), {
      target: { value: "@{value}\nD=A" },
    });
    expect(view.getByRole("option", { name: "push constant {value} Unapproved" })).toBeDefined();
    fireEvent.click(view.getByRole("button", { name: "Back to compiler" }));
    await compileSource();
    expect(JSON.parse(fetchRequest.mock.calls[1][1].body).mappings).toEqual([]);
    view.unmount();
    await act(async () => {
      view = render(<CompilationWorkspace {...workspaceAdapters} repository={repository} />);
    });
    fireEvent.click(view.getByRole("button", { name: "Mappings" }));
    expect(view.getByRole("option", { name: "push constant {value} Unapproved" })).toBeDefined();
  });

  it("offers a backup before replacing or deleting mapping drafts", async () => {
    const repository: WorkspaceRepository = {
      loadWorkspace: async () => ({ workspace: null }),
      saveWorkspace: async () => {},
    };
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: vi.fn(() => "blob:test"),
    });
    Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: vi.fn() });
    const download = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    await workspaceAdapters.mappingDraftRepository.save({
      sub: { hackText: "D=D-M", approvedHackText: "D=D-M" },
    });
    let view!: ReturnType<typeof render>;
    await act(async () => {
      view = render(<CompilationWorkspace {...workspaceAdapters} repository={repository} />);
    });
    fireEvent.click(view.getByRole("button", { name: "Mappings" }));
    fireEvent.click(view.getByRole("option", { name: "push constant {value} Empty" }));
    fireEvent.change(view.getByLabelText("Hack template editor"), { target: { value: "@7" } });
    const importedFile = new File([], "mappings.json", { type: "application/json" });
    Object.defineProperty(importedFile, "text", {
      value: async () =>
        JSON.stringify({
          mappings: [
            { vm: "push constant {number}", hack: ["@{number}"] },
            { vm: "add", hack: ["D=M"] },
            { vm: "sub", hack: ["D=D-M"] },
          ],
        }),
    });
    const chooseMappingFile = async () =>
      act(async () => {
        fireEvent.change(view.getByLabelText("Import mapping file"), {
          target: { files: [importedFile] },
        });
      });
    await chooseMappingFile();
    const replaceDialog = view.getByRole("dialog", { name: "Replace mappings?" });
    fireEvent.click(within(replaceDialog).getByRole("button", { name: "Export mappings" }));
    expect(download).toHaveBeenCalledOnce();
    download.mockClear();
    expect((view.getByLabelText("Hack template editor") as HTMLTextAreaElement).value).toBe("@7");
    expect(view.getByRole("option", { name: "add Empty" })).toBeDefined();
    fireEvent.click(within(replaceDialog).getByRole("button", { name: "Cancel" }));
    expect(view.queryByRole("dialog", { name: "Replace mappings?" })).toBeNull();
    expect((view.getByLabelText("Hack template editor") as HTMLTextAreaElement).value).toBe("@7");
    expect(view.getByRole("option", { name: "add Empty" })).toBeDefined();

    await chooseMappingFile();
    const confirmReplaceButton = within(
      view.getByRole("dialog", { name: "Replace mappings?" }),
    ).getByRole("button", { name: "Yes, replace" });
    expect(confirmReplaceButton.classList.contains("ui-button--danger")).toBe(true);
    await act(async () => {
      fireEvent.click(confirmReplaceButton);
    });
    expect(view.queryByRole("dialog", { name: "Replace mappings?" })).toBeNull();
    expect((view.getByLabelText("Hack template editor") as HTMLTextAreaElement).value).toBe(
      "@{value}",
    );
    expect(view.getByRole("option", { name: "add Unapproved" })).toBeDefined();
    await chooseMappingFile();
    const identicalImportDialog = view.getByRole("dialog", { name: "Replace mappings?" });
    await act(async () => {
      fireEvent.click(within(identicalImportDialog).getByRole("button", { name: "Yes, replace" }));
    });
    expect(view.queryByRole("dialog", { name: "Replace mappings?" })).toBeNull();
    expect(view.getByRole("option", { name: "sub Approved" })).toBeDefined();
    const invalidFile = new File([], "invalid.json");
    Object.defineProperty(invalidFile, "text", { value: async () => "not json" });
    await act(async () => {
      fireEvent.change(view.getByLabelText("Import mapping file"), {
        target: { files: [invalidFile] },
      });
    });
    expect(view.getByRole("alert").textContent).toContain("valid JSON");
    expect(view.getByRole("option", { name: "add Unapproved" })).toBeDefined();
    fireEvent.click(view.getByRole("button", { name: "Delete mappings" }));
    const dialog = view.getByRole("dialog", { name: "Delete mappings?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Export mappings" }));
    expect(download).toHaveBeenCalledOnce();
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(view.getByRole("option", { name: "add Unapproved" })).toBeDefined();
    fireEvent.click(view.getByRole("button", { name: "Delete mappings" }));
    await act(async () => {
      fireEvent.click(
        within(view.getByRole("dialog")).getByRole("button", { name: "Confirm delete" }),
      );
    });
    expect(view.getByRole("option", { name: "add Empty" })).toBeDefined();
    expect(await workspaceAdapters.mappingDraftRepository.load()).toEqual({});
    download.mockRestore();
    Reflect.deleteProperty(URL, "createObjectURL");
    Reflect.deleteProperty(URL, "revokeObjectURL");
  });

  it("uploads a Pascal program and displays its returned source representation", async () => {
    const repository: WorkspaceRepository = {
      loadWorkspace: async () => ({ workspace: null }),
      saveWorkspace: async () => {},
    };
    const pascalTraceJson = readFileSync(
      resolve("../backend/src/test/resources/trace-contract/custom-representation.expected.json"),
      "utf8",
    );
    const fetchRequest = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ trace: JSON.parse(pascalTraceJson), warnings: [] })),
      );
    vi.stubGlobal("fetch", fetchRequest);
    let view!: ReturnType<typeof render>;
    await act(async () => {
      view = render(<CompilationWorkspace {...workspaceAdapters} repository={repository} />);
    });
    fireEvent.click(view.getByRole("button", { name: "Select compiler" }));
    fireEvent.click(view.getByRole("button", { name: "Pascal" }));
    const sourceFile = new File(["42"], "Example.pas");
    Object.defineProperty(sourceFile, "text", { value: async () => "42" });

    await act(async () => {
      fireEvent.change(view.getByLabelText("Open Pascal file"), {
        target: { files: [sourceFile] },
      });
    });

    expect(fetchRequest).toHaveBeenCalledWith(
      "/api/compilations/pascal",
      expect.objectContaining({
        body: JSON.stringify({ source: { sourceFileName: "Example.pas", sourceCode: "42" } }),
      }),
    );
    expect(view.getByRole("tab", { name: "Example.pas" })).toBeDefined();
    expect(
      view.getByRole("button", { name: "Open example" }).querySelector("[data-desktop-label]")
        ?.textContent,
    ).toBe("Example: None");
    expect(
      within(view.getByRole("region", { name: "Compiler Pipeline Workbench" })).getByText(
        "Pascal source",
      ),
    ).toBeDefined();
  });
});
