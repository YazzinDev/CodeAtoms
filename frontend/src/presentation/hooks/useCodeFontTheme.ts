import { useContext, useMemo } from "react";
import { EditorView } from "@codemirror/view";
import { ExplorerSettingsContext } from "./useExplorerSettings";

/** A theme change lets CodeMirror remeasure line numbers even when the viewport stays fixed. */
export function useCodeFontTheme() {
  const { fontSizePercent } = useContext(ExplorerSettingsContext);
  return useMemo(
    () =>
      EditorView.theme({
        ".cm-scroller": { fontSize: `calc(var(--code-font-size) * ${fontSizePercent / 100})` },
      }),
    [fontSizePercent],
  );
}
