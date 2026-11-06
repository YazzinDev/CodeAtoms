import type { OptimizationRule } from "../../../domain/model/compilation/OptimizationStep";
import { FilePickerButton } from "../molecules/FilePickerButton";
import { OptimizationSettingsDropdown } from "../molecules/OptimizationSettingsDropdown";
import "./CompilationControls.css";

interface CompilationControlsProps {
  readonly isRestoring: boolean;
  readonly selectedOptimizationRules: readonly OptimizationRule[];
  readonly currentSourceCount: number;
  readonly isBusy: boolean;
  readonly onCompileJackFiles: (sourceFiles: readonly File[]) => Promise<void>;
  readonly onSelectOptimizationRules: (rules: readonly OptimizationRule[]) => void;
  readonly onApplyOptimizationRules: () => Promise<void>;
}

/** Groups file selection and optimization settings while the workspace owns compilation. */
export function CompilationControls(props: CompilationControlsProps) {
  return (
    <span className="compiler-explorer__project-actions" inert={props.isRestoring}>
      <FilePickerButton
        label="+ Open JACK files"
        inputLabel="Open JACK files"
        accept=".jack"
        multiple
        disabled={props.isRestoring}
        onFilesSelected={(sourceFiles) => void props.onCompileJackFiles(sourceFiles)}
      />
      <OptimizationSettingsDropdown
        disabled={props.isRestoring}
        selectedOptimizationRules={props.selectedOptimizationRules}
        onSelectOptimizationRules={props.onSelectOptimizationRules}
        currentSourceCount={props.currentSourceCount}
        isBusy={props.isBusy}
        onApplyOptimizationRules={props.onApplyOptimizationRules}
      />
    </span>
  );
}
