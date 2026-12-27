import type { OptimizationRule } from "../../../domain/model/compilation/OptimizationStep";
import { TARGET_COMPILERS, TargetCompiler } from "../../../application/model/TargetCompiler";
import { FilePickerButton } from "../molecules/FilePickerButton";
import { LabeledSelect } from "../molecules/LabeledSelect";
import type { SelectChoice } from "../molecules/dropdown/selection/SelectionDropdown";
import { OptimizationSettingsDropdown } from "../molecules/OptimizationSettingsDropdown";
import { DropdownItem } from "../atoms/DropdownItem";
import plusIconUrl from "../../assets/icons/controls/plus.svg";
import "./CompilationControls.css";

interface CompilationControlsProps {
  readonly isRestoring: boolean;
  readonly onShowMappings: () => void;
  readonly selectedCompiler: TargetCompiler;
  readonly selectedOptimizationRules: readonly OptimizationRule[];
  readonly canApplyOptimizationRules: boolean;
  readonly isBusy: boolean;
  readonly onSelectCompiler: (compiler: TargetCompiler) => void;
  readonly onCompileFiles: (sourceFiles: readonly File[]) => Promise<void>;
  readonly onSelectOptimizationRules: (rules: readonly OptimizationRule[]) => void;
  readonly onApplyOptimizationRules: () => Promise<void>;
}

const COMPILER_CHOICES: readonly SelectChoice<TargetCompiler>[] = Object.values(TargetCompiler).map(
  (compiler) => ({ value: compiler, label: TARGET_COMPILERS[compiler].displayName }),
);

/** Groups file selection and optimization settings while the workspace owns compilation. */
export function CompilationControls(props: CompilationControlsProps) {
  const compilerDefinition = TARGET_COMPILERS[props.selectedCompiler];
  const openSourcesLabel = `Open ${compilerDefinition.sourceDescription}`;
  return (
    <span className="compiler-explorer__project-actions" inert={props.isRestoring}>
      <FilePickerButton
        label="Open files"
        appearance="primary"
        iconUrl={plusIconUrl}
        inputLabel={openSourcesLabel}
        accept={compilerDefinition.sourceExtension}
        multiple={compilerDefinition.allowsMultipleSources}
        disabled={props.isRestoring}
        onFilesSelected={(sourceFiles) => void props.onCompileFiles(sourceFiles)}
      />
      <LabeledSelect
        label="Compiler:"
        labelInButton
        sectionLabel="Select compiler"
        accessibleLabel="Select compiler"
        value={props.selectedCompiler}
        choices={COMPILER_CHOICES}
        disabled={props.isRestoring}
        onValueChange={props.onSelectCompiler}
      />
      {(compilerDefinition.supportedOptimizations.length > 0 ||
        compilerDefinition.showJackMappings) && (
        <span className="compiler-explorer__compiler-settings">
          {compilerDefinition.supportedOptimizations.length > 0 && (
            <OptimizationSettingsDropdown
              disabled={props.isRestoring}
              supportedOptimizations={compilerDefinition.supportedOptimizations}
              selectedOptimizationRules={props.selectedOptimizationRules}
              onSelectOptimizationRules={props.onSelectOptimizationRules}
              canApplyOptimizationRules={props.canApplyOptimizationRules}
              isBusy={props.isBusy}
              onApplyOptimizationRules={props.onApplyOptimizationRules}
            />
          )}
          {compilerDefinition.showJackMappings && (
            <DropdownItem disabled={props.isRestoring} onClick={props.onShowMappings}>
              Mappings
            </DropdownItem>
          )}
        </span>
      )}
    </span>
  );
}
