import "./TextRepresentationViewer.css";
import { projectEditorTextContent } from "../../codemirror/projectEditorTextContent";
import { sourceFileFocusExtension } from "../../codemirror/sourceFileFocusExtension";
import { preventTextSelection } from "../../codemirror/preventTextSelection";
import { useEffect, useMemo, useState } from "react";
import CodeMirror from "@uiw/react-codemirror";
import type { Extension } from "@uiw/react-codemirror";
import type { EditorView } from "@codemirror/view";
import type { FragmentId } from "../../../domain/model/fragment/FragmentId";
import type { TextContent } from "../../../domain/model/representation/content/TextContent";
import { fragmentInteractionExtension } from "../../codemirror/fragmentInteractionExtension";
import {
  fragmentHighlightExtension,
  setFragmentHighlights,
} from "../../codemirror/fragmentHighlightExtension.ts";
import { calculateTextScrollTarget } from "../../../application/services/RepresentationScrollService";
import { optimizationChangeHighlightExtension } from "../../codemirror/optimizationChangeHighlightExtension";
import type { OptimizationChangeHighlight } from "../../model/OptimizationChangeHighlight";

// Keep CodeMirror's setup stable across hover-driven React renders.
const editorBasicSetup = {
  lineNumbers: true,
  foldGutter: false,
  highlightActiveLine: false,
  highlightActiveLineGutter: false,
  autocompletion: false,
  closeBrackets: false,
};

interface TextRepresentationViewerProps {
  readonly fragmentDepths?: ReadonlyMap<FragmentId, number>;
  readonly sourceFileFragments?: ReadonlySet<FragmentId>;
  readonly optimizationChangeHighlight?: OptimizationChangeHighlight;
  readonly content: TextContent;
  readonly selectedDirectFragmentIds: ReadonlySet<FragmentId>;
  readonly selectedContextualFragmentIds: ReadonlySet<FragmentId>;
  readonly previewDirectFragmentIds: ReadonlySet<FragmentId>;
  readonly previewContextualFragmentIds: ReadonlySet<FragmentId>;
  readonly hoveredFragmentId?: FragmentId | null;
  readonly isSelectionOrigin?: boolean;
  readonly onFragmentClick: (targetFragmentId: FragmentId) => void;
  readonly onFragmentHover: (targetFragmentId: FragmentId | null) => void;
}

/**
 * Displays an interactive, read-only CodeMirror representation.
 */
export function TextRepresentationViewer(props: TextRepresentationViewerProps) {
  const {
    content: sourceContent,
    selectedDirectFragmentIds,
    selectedContextualFragmentIds,
    previewDirectFragmentIds,
    previewContextualFragmentIds,
    hoveredFragmentId,
    isSelectionOrigin,
    onFragmentClick,
    onFragmentHover,
  } = props;
  const content = useMemo(() => projectEditorTextContent(sourceContent), [sourceContent]);
  const [editorView, setEditorView] = useState<EditorView | null>(null);

  /**
   * Caches the click and hover interaction extension and its fragment range index.
   * It is recreated only when the content or interaction callbacks change.
   */
  const interactionExtension: Extension = useMemo(
    () =>
      fragmentInteractionExtension(content, onFragmentClick, onFragmentHover, props.fragmentDepths),
    [content, onFragmentClick, onFragmentHover, props.fragmentDepths],
  );

  // Build the range lookup and highlight field only when the content changes.
  const highlightExtension = useMemo(() => fragmentHighlightExtension(content), [content]);

  // Send updated selection, preview, and hover sets without replacing the extensions.
  useEffect(() => {
    if (editorView !== null && editorView.state.field(highlightExtension, false) !== undefined) {
      editorView.dispatch({
        effects: setFragmentHighlights.of({
          selectedDirectFragmentIds,
          selectedContextualFragmentIds,
          previewDirectFragmentIds,
          previewContextualFragmentIds,
          hoveredFragmentId: hoveredFragmentId ?? null,
        }),
      });
    }
  }, [
    editorView,
    highlightExtension,
    selectedDirectFragmentIds,
    selectedContextualFragmentIds,
    previewDirectFragmentIds,
    previewContextualFragmentIds,
    hoveredFragmentId,
  ]);

  // Synchronize vertical scroll to center target fragments when selected from other representations.
  useEffect(() => {
    if (editorView === null || isSelectionOrigin) {
      return;
    }

    if (selectedDirectFragmentIds.size === 0 && selectedContextualFragmentIds.size === 0) {
      return;
    }

    const textScrollTarget = calculateTextScrollTarget(
      content.fragmentMappings,
      selectedDirectFragmentIds,
      selectedContextualFragmentIds,
      {
        clientHeight: editorView.scrollDOM.clientHeight,
        scrollHeight: editorView.scrollDOM.scrollHeight,
        defaultLineHeight: editorView.defaultLineHeight,
        docLength: editorView.state.doc.length,
        resolveLineLayoutAtOffset: (characterOffset: number) => {
          const lineBlock = editorView.lineBlockAt(characterOffset);
          return {
            top: lineBlock.top,
            bottom: lineBlock.bottom,
            height: lineBlock.height,
          };
        },
      },
    );

    if (textScrollTarget !== null) {
      editorView.scrollDOM.scrollTo({ top: textScrollTarget.targetScrollTop, behavior: "instant" });
    }
  }, [
    editorView,
    content,
    selectedDirectFragmentIds,
    selectedContextualFragmentIds,
    isSelectionOrigin,
  ]);

  /**
   * Combines extensions into the configuration passed to CodeMirror.
   */
  const sourceFocusExtension: Extension = useMemo(
    () =>
      props.sourceFileFragments === undefined
        ? []
        : sourceFileFocusExtension(content, props.sourceFileFragments),
    [content, props.sourceFileFragments],
  );

  // Optimization changes stay fixed for this step while selection and hover update separately.
  const optimizationChangeExtension: Extension = useMemo(
    () =>
      props.optimizationChangeHighlight
        ? optimizationChangeHighlightExtension(content, props.optimizationChangeHighlight)
        : [],
    [content, props.optimizationChangeHighlight],
  );
  const extensions: Extension[] = useMemo(
    () => [
      interactionExtension,
      highlightExtension,
      sourceFocusExtension,
      optimizationChangeExtension,
      preventTextSelection,
    ],
    [interactionExtension, highlightExtension, sourceFocusExtension, optimizationChangeExtension],
  );

  return (
    <CodeMirror
      className="representation-editor"
      value={content.text}
      extensions={extensions}
      readOnly={true}
      editable={false}
      theme="light"
      basicSetup={editorBasicSetup}
      onCreateEditor={setEditorView}
    />
  );
}
