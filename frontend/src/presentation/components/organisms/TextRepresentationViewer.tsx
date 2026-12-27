import "./TextRepresentationViewer.css";
import { representationSyntaxExtension } from "../../codemirror/syntax/representationSyntaxExtension";
import { projectEditorTextContent } from "../../codemirror/content/projectEditorTextContent";
import { resolveFragmentNavigationMappings } from "../../codemirror/content/resolveFragmentNavigationMappings";
import { FragmentRangeIndex } from "../../codemirror/content/FragmentRangeIndex";
import {
  setSourceFileDecorations,
  sourceFileFocusExtension,
} from "../../codemirror/highlighting/sourceFileFocusExtension";
import { preventTextSelectionExtension } from "../../codemirror/interaction/preventTextSelectionExtension";
import { useCodeFontTheme } from "../../hooks/useCodeFontTheme";
import { ExplorerSettingsContext } from "../../hooks/useExplorerSettings";
import { useContext, useEffect, useLayoutEffect, useMemo, useState } from "react";
import CodeMirror from "@uiw/react-codemirror";
import type { Extension } from "@uiw/react-codemirror";
import { Decoration, EditorView, type DecorationSet } from "@codemirror/view";
import type { FragmentId } from "../../../domain/model/fragment/FragmentId";
import type { GraphIndices } from "../../../domain/services/GraphIndices";
import type { TextContent } from "../../../domain/model/representation/content/TextContent";
import { fragmentInteractionExtension } from "../../codemirror/interaction/fragmentInteractionExtension";
import {
  fragmentHighlightExtension,
  setFragmentHighlights,
} from "../../codemirror/highlighting/fragmentHighlightExtension";
import { calculateTextScrollTarget } from "../../../application/services/RepresentationScrollService";
import { optimizationChangeHighlightExtension } from "../../codemirror/highlighting/optimizationChangeHighlightExtension";
import type { RelatedFragments } from "../../hooks/useRelatedFragmentIds";
import type { OptimizationChangeHighlight } from "../../model/OptimizationChangeHighlight";
import {
  fragmentKeyboardNavigation,
  setKeyboardFragmentRelations,
} from "../../codemirror/interaction/fragmentKeyboardNavigation";

// Keep CodeMirror's setup stable across hover-driven React renders.
const editorBasicSetup = {
  lineNumbers: true,
  foldGutter: false,
  highlightActiveLine: false,
  highlightActiveLineGutter: false,
  autocompletion: false,
  closeBrackets: false,
  bracketMatching: false,
};

interface TextRepresentationViewerProps {
  readonly title: string;
  readonly navigationHint?: string;
  readonly canDelete?: boolean;
  readonly labelByFragmentId: ReadonlyMap<FragmentId, string>;
  readonly childrenByFragmentId: GraphIndices["childrenByFragmentId"];
  readonly parentByFragmentId: GraphIndices["parentByFragmentId"];
  readonly fragmentDepths?: ReadonlyMap<FragmentId, number>;
  readonly sourceFileDecorations?: DecorationSet;
  readonly optimizationChangeHighlight?: OptimizationChangeHighlight;
  readonly content: TextContent;
  readonly selectedRelatedFragments: RelatedFragments;
  readonly previewDirectFragmentIds: ReadonlySet<FragmentId>;
  readonly previewContextualFragmentIds: ReadonlySet<FragmentId>;
  readonly keyboardPreviewFragmentId: FragmentId | null;
  readonly hoveredFragmentId?: FragmentId | null;
  readonly isSelectionOrigin?: boolean;
  readonly onFragmentClick: (targetFragmentId: FragmentId) => void;
  readonly onFragmentHover: (targetFragmentId: FragmentId | null) => void;
  readonly onFragmentKeyboardPreview: (targetFragmentId: FragmentId | null) => void;
}

/**
 * Displays an interactive, read-only CodeMirror representation.
 */
export function TextRepresentationViewer(props: TextRepresentationViewerProps) {
  const {
    content: sourceContent,
    selectedRelatedFragments,
    previewDirectFragmentIds,
    previewContextualFragmentIds,
    keyboardPreviewFragmentId,
    hoveredFragmentId,
    isSelectionOrigin,
    onFragmentClick,
    onFragmentHover,
    onFragmentKeyboardPreview,
  } = props;
  const {
    directFragmentIds: selectedDirectFragmentIds,
    contextualFragmentIds: selectedContextualFragmentIds,
  } = selectedRelatedFragments;
  const content = useMemo(() => projectEditorTextContent(sourceContent), [sourceContent]);
  const [editorView, setEditorView] = useState<EditorView | null>(null);
  const { autoScroll } = useContext(ExplorerSettingsContext);
  const codeFontTheme = useCodeFontTheme();

  const representationLabel = props.title;
  const rangeIndex = useMemo(
    () => new FragmentRangeIndex(content, props.fragmentDepths),
    [content, props.fragmentDepths],
  );
  const scrollMappings = useMemo(() => resolveFragmentNavigationMappings(content), [content]);
  useLayoutEffect(() => {
    if (!editorView) {
      return;
    }
    editorView.scrollDOM.setAttribute("aria-label", representationLabel);
    if (props.navigationHint) {
      editorView.scrollDOM.setAttribute("aria-description", props.navigationHint);
    } else {
      editorView.scrollDOM.removeAttribute("aria-description");
    }
    if (props.canDelete) {
      editorView.scrollDOM.setAttribute("aria-keyshortcuts", "Delete");
    } else {
      editorView.scrollDOM.removeAttribute("aria-keyshortcuts");
    }
    // CodeMirror supplies textbox semantics even for non-editable code.
    editorView.contentDOM.removeAttribute("role");
    editorView.contentDOM.removeAttribute("aria-multiline");
    editorView.contentDOM.removeAttribute("aria-readonly");
  }, [editorView, representationLabel, props.navigationHint, props.canDelete]);

  const keyboardExtension = useMemo(
    () => [
      fragmentKeyboardNavigation(
        rangeIndex,
        onFragmentClick,
        props.labelByFragmentId,
        onFragmentKeyboardPreview,
        props.childrenByFragmentId,
        props.parentByFragmentId,
        props.optimizationChangeHighlight,
      ),
    ],
    [
      rangeIndex,
      onFragmentClick,
      onFragmentKeyboardPreview,
      props.labelByFragmentId,
      props.childrenByFragmentId,
      props.parentByFragmentId,
      props.optimizationChangeHighlight,
    ],
  );

  /**
   * Keeps pointer interaction stable across highlight changes.
   */
  const interactionExtension: Extension = useMemo(
    () => fragmentInteractionExtension(rangeIndex, onFragmentClick, onFragmentHover),
    [rangeIndex, onFragmentClick, onFragmentHover],
  );

  const highlightExtension = useMemo(() => fragmentHighlightExtension(content), [content]);

  // Send updated selection, preview, and hover sets without replacing the extensions.
  useEffect(() => {
    if (editorView !== null && editorView.state.field(highlightExtension, false) !== undefined) {
      editorView.dispatch({
        effects: [
          setFragmentHighlights.of({
            selectedDirectFragmentIds: selectedRelatedFragments.directFragmentIds,
            selectedContextualFragmentIds: selectedRelatedFragments.contextualFragmentIds,
            previewDirectFragmentIds,
            previewContextualFragmentIds,
            keyboardPreviewFragmentId,
            hoveredFragmentId: hoveredFragmentId ?? null,
          }),
          setKeyboardFragmentRelations.of(selectedRelatedFragments),
        ],
      });
    }
  }, [
    editorView,
    highlightExtension,
    selectedRelatedFragments,
    previewDirectFragmentIds,
    previewContextualFragmentIds,
    keyboardPreviewFragmentId,
    hoveredFragmentId,
  ]);

  // Synchronize vertical scroll to center target fragments when selected from other representations.
  useEffect(() => {
    if (!autoScroll || editorView === null || isSelectionOrigin) {
      return;
    }

    if (selectedDirectFragmentIds.size === 0 && selectedContextualFragmentIds.size === 0) {
      return;
    }

    const textScrollTarget = calculateTextScrollTarget(
      scrollMappings,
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
    autoScroll,
    editorView,
    scrollMappings,
    selectedDirectFragmentIds,
    selectedContextualFragmentIds,
    isSelectionOrigin,
  ]);

  useLayoutEffect(() => {
    const decorations = props.sourceFileDecorations ?? Decoration.none;
    // The first frame of a source tab should already show its part of the shared document.
    if (editorView && editorView.state.field(sourceFileFocusExtension) !== decorations) {
      editorView.dispatch({ effects: setSourceFileDecorations.of(decorations) });
    }
  }, [editorView, props.sourceFileDecorations]);

  // Optimization changes stay fixed for this step while selection and hover update separately.
  const optimizationChangeExtension: Extension = useMemo(
    () =>
      props.optimizationChangeHighlight
        ? optimizationChangeHighlightExtension(content, props.optimizationChangeHighlight)
        : [],
    [content, props.optimizationChangeHighlight],
  );
  const syntaxExtension: Extension = useMemo(
    () => representationSyntaxExtension(content.syntax, content.text),
    [content.syntax, content.text],
  );

  /**
   * Combines extensions into the configuration passed to CodeMirror.
   */
  const extensions: Extension[] = useMemo(
    () => [
      codeFontTheme,
      syntaxExtension,
      interactionExtension,
      keyboardExtension,
      highlightExtension,
      sourceFileFocusExtension,
      optimizationChangeExtension,
      preventTextSelectionExtension,
    ],
    [
      codeFontTheme,
      syntaxExtension,
      interactionExtension,
      keyboardExtension,
      highlightExtension,
      optimizationChangeExtension,
    ],
  );

  return (
    <div className="representation-editor-wrapper">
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
    </div>
  );
}
