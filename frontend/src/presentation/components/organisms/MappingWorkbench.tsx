import { useId, useState, type Ref } from "react";
import { VM_HACK_PATTERNS } from "../../../application/model/VmHackMapping";
import { useListboxNavigation } from "../../hooks/useListboxNavigation";
import { Button } from "../atoms/Button";
import { MappingEditor } from "../atoms/MappingEditor";
import { SvgIcon } from "../atoms/SvgIcon";
import { FilePickerButton } from "../molecules/FilePickerButton";
import { MappingValidationPanel } from "../molecules/MappingValidationPanel";
import type { MappingDrafts } from "../../../application/model/MappingDraft";
import type { MappingValidator } from "../../../application/ports/MappingValidator";
import arrowLeftIconUrl from "../../assets/icons/navigation/arrow-left.svg";
import exportIconUrl from "../../assets/icons/controls/export.svg";
import importFileIconUrl from "../../assets/icons/controls/import-file.svg";
import trashIconUrl from "../../assets/icons/controls/trash.svg";
import { MappingConfirmationDialog } from "./MappingConfirmationDialog";
import "./OptimizationStepList.css";
import "../molecules/OptimizationStepOption.css";
import "./MappingWorkbench.css";

const mappingGroups = [
  { label: "Arithmetic", commands: ["add", "sub", "neg"] },
  { label: "Logic", commands: ["and", "or", "not", "eq", "lt", "gt"] },
  { label: "Memory Access", commands: ["push", "pop"] },
  { label: "Control Flow", commands: ["label", "goto", "if-goto"] },
  { label: "Function Calls", commands: ["function", "call", "return"] },
].map(({ label, commands }) => ({
  label,
  vmPatterns: VM_HACK_PATTERNS.filter((vmPattern) => commands.includes(vmPattern.split(" ", 1)[0])),
}));

const mappingOptions = mappingGroups.flatMap(({ vmPatterns }) => vmPatterns);

interface MappingWorkbenchProps {
  readonly mappingDrafts: MappingDrafts;
  readonly mappingValidator: MappingValidator;
  readonly parseMappingDrafts: (fileText: string) => MappingDrafts;
  readonly approvedVmPatterns: ReadonlySet<string>;
  readonly onEditMapping: (vmPattern: string, hackText: string) => void;
  readonly onMappingValidated: (vmPattern: string, hackText: string, passed: boolean) => void;
  readonly onImportMappings: (importedDrafts: MappingDrafts) => Promise<boolean>;
  readonly onRequestDeleteMappings: () => void;
  readonly onExportMappings: () => void;
  readonly backButtonRef?: Ref<HTMLButtonElement>;
  readonly onClose: () => void;
  readonly storageError: boolean;
}

/** Edits user-owned Hack templates for the supported VM patterns. */
export function MappingWorkbench({ backButtonRef, ...props }: MappingWorkbenchProps) {
  const [selectedVmPattern, setSelectedVmPattern] = useState(mappingOptions[0]);
  const [importError, setImportError] = useState<string | null>(null);
  const [pendingImportedDrafts, setPendingImportedDrafts] = useState<MappingDrafts | null>(null);
  const selectedPatternIndex = mappingOptions.indexOf(selectedVmPattern);
  const selectedHackText = props.mappingDrafts[selectedVmPattern] ?? "";
  const listboxId = useId();
  const hintId = useId();
  const { listboxRef, selectWithPointer, handleListboxFocus, handleListboxKeyDown } =
    useListboxNavigation(selectedPatternIndex, mappingOptions, (patternIndex) =>
      setSelectedVmPattern(mappingOptions[patternIndex]),
    );

  function renderMappingOption(vmPattern: string) {
    const patternIndex = mappingOptions.indexOf(vmPattern);
    const mappingStatus = !props.mappingDrafts[vmPattern]?.trim()
      ? "Empty"
      : props.approvedVmPatterns.has(vmPattern)
        ? "Approved"
        : "Unapproved";
    return (
      <div
        key={vmPattern}
        id={`${listboxId}-${patternIndex}`}
        role="option"
        className="optimization-comparison__step mapping-workbench__command"
        aria-selected={selectedPatternIndex === patternIndex}
        onClick={() => selectWithPointer(patternIndex)}
      >
        <strong>{vmPattern}</strong>{" "}
        <span className="mapping-workbench__status" data-status={mappingStatus.toLowerCase()}>
          {mappingStatus}
        </span>
      </div>
    );
  }

  async function importMappingFile(mappingFile: File): Promise<void> {
    setImportError(null);
    try {
      // Confirm every valid import so the file selection receives visible feedback.
      const importedDrafts = props.parseMappingDrafts(await mappingFile.text());
      setPendingImportedDrafts(importedDrafts);
    } catch (error) {
      setImportError(error instanceof Error ? error.message : "Could not read the mapping file.");
    }
  }

  async function confirmMappingImport(): Promise<void> {
    // Keep the pending import available when browser storage cannot be updated.
    if (pendingImportedDrafts !== null && (await props.onImportMappings(pendingImportedDrafts))) {
      setPendingImportedDrafts(null);
    }
  }

  return (
    <section className="mapping-workbench" aria-label="Mapping Editor">
      <header className="mapping-workbench__header">
        <div className="mapping-workbench__navigation">
          <Button ref={backButtonRef} title="Back to compiler" onClick={props.onClose}>
            <SvgIcon iconUrl={arrowLeftIconUrl} size={14} /> Back to compiler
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
          <Button title="Export mappings" onClick={props.onExportMappings}>
            <SvgIcon iconUrl={exportIconUrl} size={14} /> Export mappings
          </Button>
          <div className="mapping-workbench__delete-group">
            <Button
              appearance="danger"
              title="Delete mappings"
              onClick={props.onRequestDeleteMappings}
            >
              <SvgIcon iconUrl={trashIconUrl} size={14} /> Delete mappings
            </Button>
          </div>
        </div>
      </header>
      {props.storageError && <p role="alert">Could not load or save mappings in this browser.</p>}
      {importError && <p role="alert">{importError}</p>}
      <div className="mapping-workbench__content">
        <aside className="mapping-workbench__list" aria-label="Mappings">
          <h3>Mappings</h3>
          <div
            ref={listboxRef}
            role="listbox"
            aria-label="VM commands"
            aria-describedby={hintId}
            aria-activedescendant={`${listboxId}-${selectedPatternIndex}`}
            tabIndex={0}
            className="optimization-comparison__step-list mapping-workbench__options"
            onFocus={handleListboxFocus}
            onKeyDown={handleListboxKeyDown}
          >
            {mappingGroups.map(({ label, vmPatterns }, groupIndex) => {
              const labelId = `${listboxId}-group-${groupIndex}`;
              return (
                <div
                  key={label}
                  role="group"
                  aria-labelledby={labelId}
                  className="mapping-workbench__group"
                >
                  <span id={labelId} className="mapping-workbench__group-label">
                    {label}
                  </span>
                  {vmPatterns.map(renderMappingOption)}
                </div>
              );
            })}
          </div>
          <p id={hintId} className="ui-accessible-text">
            Use arrow keys, Home or End to select a mapping. Type to search by command.
          </p>
        </aside>
        <div className="mapping-workbench__editor">
          <h3>
            Hack template for <code>{selectedVmPattern}</code>
          </h3>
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
          />
          <section className="mapping-workbench__help" aria-label="How to use">
            <h3>How to use</h3>
            <p>
              Select a VM command and enter its Hack instructions, one per line. Use placeholders
              from the command for its operands.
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
                  For static variables, use <code>{"{class}"}</code> for the current class. For
                  class <code>Main</code> and index 0:
                </p>
                <pre>
                  <code>{"@{class}.{index} → @Main.0"}</code>
                </pre>
              </div>
            </div>
          </section>
        </aside>
      </div>
      {pendingImportedDrafts !== null && (
        <MappingConfirmationDialog
          operation="replace"
          storageError={props.storageError}
          onExportMappings={props.onExportMappings}
          onConfirm={confirmMappingImport}
          onClose={() => setPendingImportedDrafts(null)}
        />
      )}
    </section>
  );
}
