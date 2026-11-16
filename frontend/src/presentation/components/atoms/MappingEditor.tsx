import { useMemo } from "react";
import CodeMirror from "@uiw/react-codemirror";
import { EditorView } from "@codemirror/view";
import { representationSyntaxExtension } from "../../codemirror/syntax/representationSyntaxExtension";

interface MappingEditorProps {
  readonly vmPattern: string;
  readonly hackText: string;
  readonly onEditHackText: (hackText: string) => void;
}

/** Edits Hack code using the same syntax palette as the compiler representations. */
export function MappingEditor({ vmPattern, hackText, onEditHackText }: MappingEditorProps) {
  const extensions = useMemo(
    () => [
      representationSyntaxExtension("hack", hackText),
      EditorView.contentAttributes.of({ "aria-label": `Hack template for ${vmPattern}` }),
    ],
    [vmPattern, hackText],
  );
  return (
    <CodeMirror
      className="mapping-workbench__code"
      value={hackText}
      extensions={extensions}
      onChange={onEditHackText}
      basicSetup={{ foldGutter: false }}
    />
  );
}
