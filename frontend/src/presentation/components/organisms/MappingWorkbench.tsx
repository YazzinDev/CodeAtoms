import { useEffect, useRef, useState } from "react";
import type { MappingDrafts } from "../../../application/model/MappingDraft";
import type { MappingFileService } from "../../../application/ports/MappingFileService";
import type { MappingValidator } from "../../../application/ports/MappingValidator";
import { mappingOptions } from "../../model/mappingCommands";
import { MappingCommandList, MappingCommandNavigation } from "./MappingCommandList";
import { Button } from "../atoms/Button";
import { MappingEditor } from "../atoms/MappingEditor";
import { MappingStatus } from "../atoms/MappingStatus";
import { SvgIcon } from "../atoms/SvgIcon";
import { FilePickerButton } from "../molecules/FilePickerButton";
import { MappingHelpButton } from "../molecules/MappingHelpButton";
import { MappingValidationPanel } from "../molecules/MappingValidationPanel";
import arrowLeftIconUrl from "../../assets/icons/navigation/arrow-left.svg";
import exportIconUrl from "../../assets/icons/controls/export.svg";
import importFileIconUrl from "../../assets/icons/controls/import-file.svg";
import trashIconUrl from "../../assets/icons/controls/trash.svg";
import { MappingConfirmationDialog } from "./MappingConfirmationDialog";
import "./MappingWorkbench.css";

type PendingMappingChange =
  | { readonly operation: "replace"; readonly drafts: MappingDrafts }
  | { readonly operation: "delete" };

interface MappingWorkbenchProps {
  readonly mappingDrafts: MappingDrafts;
  readonly mappingValidator: MappingValidator;
  readonly mappingFileService: MappingFileService;
  readonly approvedVmPatterns: ReadonlySet<string>;
  readonly onEditMapping: (vmPattern: string, hackText: string) => void;
  readonly onMappingValidated: (vmPattern: string, hackText: string, passed: boolean) => void;
  readonly onImportMappings: (importedDrafts: MappingDrafts) => Promise<boolean>;
  readonly onDeleteMappings: () => Promise<boolean>;
  readonly onClose: () => void;
  readonly storageError: boolean;
}

/** Switches command controls without remounting the code editor or validation queue. */
function useCompactMappingLayout() {
  const [query] = useState(() => window.matchMedia?.("(max-width: 800px)"));
  const [compact, setCompact] = useState(query?.matches ?? false);
  useEffect(() => {
    const updateLayout = () => setCompact(query.matches);
    query?.addEventListener("change", updateLayout);
    return () => query?.removeEventListener("change", updateLayout);
  }, [query]);
  return compact;
}

/** Edits user-owned Hack templates for the supported VM patterns. */
export function MappingWorkbench(props: MappingWorkbenchProps) {
  const compact = useCompactMappingLayout();
  const CommandPicker = compact ? MappingCommandNavigation : MappingCommandList;
  const [selectedVmPattern, setSelectedVmPattern] = useState(mappingOptions[0]);
  const [importError, setImportError] = useState<string | null>(null);
  const [pendingChange, setPendingChange] = useState<PendingMappingChange | null>(null);
  const selectedHackText = props.mappingDrafts[selectedVmPattern] ?? "";
  const backButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    // Let the diagnostics dialog release focus before focusing the editor.
    const frame = requestAnimationFrame(() => backButtonRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, []);

  function exportMappings(): void {
    props.mappingFileService.download(props.mappingDrafts);
  }

  async function importMappingFile(mappingFile: File): Promise<void> {
    setImportError(null);
    try {
      // Confirm every valid import so the file selection receives visible feedback.
      const importedDrafts = props.mappingFileService.parse(await mappingFile.text());
      setPendingChange({ operation: "replace", drafts: importedDrafts });
    } catch (error) {
      setImportError(error instanceof Error ? error.message : "Could not read the mapping file.");
    }
  }

  async function confirmChange(change: PendingMappingChange): Promise<void> {
    const saved =
      change.operation === "delete"
        ? await props.onDeleteMappings()
        : await props.onImportMappings(change.drafts);

    // Keep the dialog open when browser storage cannot be updated.
    if (saved) {
      setPendingChange(null);
    }
  }

  return (
    <section
      className="mapping-workbench"
      data-layout={compact ? "mobile" : "desktop"}
      aria-label="Mapping Editor"
    >
      <header className="mapping-workbench__header">
        <div className="mapping-workbench__navigation">
          <Button ref={backButtonRef} title="Back to compiler" onClick={props.onClose}>
            <SvgIcon iconUrl={arrowLeftIconUrl} size={compact ? 16 : 14} /> Back to compiler
          </Button>
          <h2>Mapping Editor</h2>
        </div>
        <div className="mapping-workbench__actions">
          <FilePickerButton
            label="Import mappings"
            title="Import mappings"
            appearance="default"
            iconUrl={importFileIconUrl}
            inputLabel="Import mapping file"
            accept=".json,application/json"
            onFilesSelected={(files) => void importMappingFile(files[0])}
          />
          <Button title="Export mappings" onClick={exportMappings}>
            <SvgIcon iconUrl={exportIconUrl} size={14} /> Export mappings
          </Button>
          <div className="mapping-workbench__delete-group">
            <Button
              appearance="danger"
              title="Delete mappings"
              onClick={() => setPendingChange({ operation: "delete" })}
            >
              <SvgIcon iconUrl={trashIconUrl} size={14} /> Delete mappings
            </Button>
          </div>
        </div>
      </header>
      {props.storageError && <p role="alert">Could not load or save mappings in this browser.</p>}
      {importError && <p role="alert">{importError}</p>}
      <div className="mapping-workbench__content">
        <CommandPicker
          selectedVmPattern={selectedVmPattern}
          mappingDrafts={props.mappingDrafts}
          approvedVmPatterns={props.approvedVmPatterns}
          onSelectPattern={setSelectedVmPattern}
        />
        <div className="mapping-workbench__editor">
          {compact ? (
            <div className="mapping-workbench__editor-header">
              <h3>Hack template</h3>
              <MappingStatus
                hackText={selectedHackText}
                approved={props.approvedVmPatterns.has(selectedVmPattern)}
              />
              <MappingHelpButton />
            </div>
          ) : (
            <h3>
              Hack template for <code>{selectedVmPattern}</code>
            </h3>
          )}
          {/* Recreate the editor when the command changes so delayed updates cannot replace another draft. */}
          <MappingEditor
            key={selectedVmPattern}
            vmPattern={selectedVmPattern}
            hackText={selectedHackText}
            onEditHackText={(hackText) => props.onEditMapping(selectedVmPattern, hackText)}
          />
        </div>
        <aside className="mapping-workbench__sidebar">
          <MappingValidationPanel
            mappingValidator={props.mappingValidator}
            selectedVmPattern={selectedVmPattern}
            mappingDrafts={props.mappingDrafts}
            approvedVmPatterns={props.approvedVmPatterns}
            onMappingValidated={props.onMappingValidated}
            onOpenFailure={compact ? setSelectedVmPattern : undefined}
          />
          {!compact && <MappingHelp />}
        </aside>
      </div>
      {pendingChange !== null && (
        <MappingConfirmationDialog
          operation={pendingChange.operation}
          storageError={props.storageError}
          onExportMappings={exportMappings}
          onConfirm={() => confirmChange(pendingChange)}
          onClose={() => setPendingChange(null)}
        />
      )}
    </section>
  );
}

function MappingHelp() {
  return (
    <section className="mapping-workbench__help" aria-label="How to use">
      <h3>How to use</h3>
      <p>
        Select a VM command and enter its Hack instructions, one per line. Use placeholders from the
        command for its operands.
      </p>
      <div className="mapping-workbench__help-examples">
        <div>
          <p>
            For example, <code>push constant {"{value}"}</code> can refer to its operand as:
          </p>
          <pre>
            <code>{"@{value}"}</code>
          </pre>
        </div>
        <div>
          <p>
            For static variables, use <code>{"{class}"}</code> for the current class. For class{" "}
            <code>Main</code> and index 0:
          </p>
          <pre>
            <code>{"@{class}.{index} → @Main.0"}</code>
          </pre>
        </div>
      </div>
    </section>
  );
}
