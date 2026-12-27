import { useId, useMemo } from "react";
import CodeMirror from "@uiw/react-codemirror";
import { EditorView } from "@codemirror/view";
import { useCodeFontTheme } from "../../hooks/useCodeFontTheme";
import { representationSyntaxExtension } from "../../codemirror/syntax/representationSyntaxExtension";

interface MappingEditorProps {
  readonly vmPattern: string;
  readonly hackText: string;
  readonly onEditHackText: (hackText: string) => void;
}

/** Edits Hack code using the same syntax palette as the compiler representations. */
export function MappingEditor({ vmPattern, hackText, onEditHackText }: MappingEditorProps) {
  const hintId = useId();
  const codeFontTheme = useCodeFontTheme();
  const extensions = useMemo(
    () => [
      codeFontTheme,
      representationSyntaxExtension("hack", hackText),
      EditorView.contentAttributes.of({
        "aria-label": `Hack template for ${vmPattern}`,
        "aria-describedby": hintId,
      }),
    ],
    [vmPattern, hackText, hintId, codeFontTheme],
  );
  return (
    <>
      <CodeMirror
        className="mapping-workbench__code"
        value={hackText}
        extensions={extensions}
        onChange={onEditHackText}
        basicSetup={{ foldGutter: false }}
      />
      <small id={hintId}>Press Esc then Tab to leave the editor.</small>
    </>
  );
}
