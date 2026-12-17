import { useMemo } from "react";
import type { CompilationExample } from "../../../application/model/CompilationExample";
import { TARGET_COMPILERS } from "../../../application/model/TargetCompiler";
import { LabeledSelect } from "./LabeledSelect";

export interface ExampleSelectionOptions {
  readonly examples: readonly Pick<CompilationExample, "id" | "label" | "compiler">[];
  readonly selectedExampleId?: string;
  readonly disabled: boolean;
  readonly onSelectExample: (exampleId: string) => void;
}

/** Groups available examples by compiler and reports the chosen example ID. */
export function ExampleSelection({ options }: { readonly options?: ExampleSelectionOptions }) {
  const examples = options?.examples;
  const choices = useMemo(
    () =>
      examples?.map((example) => ({
        value: example.id,
        label: example.label,
        group: TARGET_COMPILERS[example.compiler].displayName,
      })) ?? [],
    [examples],
  );

  return (
    <LabeledSelect
      disabled={options?.disabled}
      label="Example:"
      labelInButton
      sectionLabel="Examples"
      accessibleLabel="Open example"
      value={options?.selectedExampleId ?? ""}
      placeholder="None"
      choices={choices}
      onValueChange={(exampleId) => options?.onSelectExample(exampleId)}
    />
  );
}
