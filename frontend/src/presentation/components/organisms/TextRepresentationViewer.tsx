import "./TextRepresentationViewer.css";
import type { Stage } from "../../../domain/model/representation/Stage";
import { representationSyntaxExtension } from "../../codemirror/syntax/representationSyntaxExtension";
import { projectEditorTextContent } from "../../codemirror/content/projectEditorTextContent";
import { sourceFileFocusExtension } from "../../codemirror/highlighting/sourceFileFocusExtension";
import { preventTextSelectionExtension } from "../../codemirror/interaction/preventTextSelectionExtension";
import { useEffect, useId, useMemo, useState } from "react";
import CodeMirror from "@uiw/react-codemirror";
import type { Extension } from "@uiw/react-codemirror";
import { EditorView } from "@codemirror/view";
import type { FragmentId } from "../../../domain/model/fragment/FragmentId";
import type { Fragment } from "../../../domain/model/fragment/Fragment";
import type { TextContent } from "../../../domain/model/representation/content/TextContent";
import { fragmentInteractionExtension } from "../../codemirror/interaction/fragmentInteractionExtension";
import {
  fragmentHighlightExtension,
  setFragmentHighlights,
} from "../../codemirror/highlighting/fragmentHighlightExtension";
import { calculateTextScrollTarget } from "../../../application/services/RepresentationScrollService";
import { optimizationChangeHighlightExtension } from "../../codemirror/highlighting/optimizationChangeHighlightExtension";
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
  readonly stage: Stage;
  readonly title?: string;
  readonly fragmentDepths?: ReadonlyMap<FragmentId, number>;
  readonly sourceFileFragments?: ReadonlySet<FragmentId>;
  readonly optimizationChangeHighlight?: OptimizationChangeHighlight;
  readonly content: TextContent;
  readonly fragmentById: ReadonlyMap<FragmentId, Fragment>;
  readonly selectedDirectFragmentIds: ReadonlySet<FragmentId>;
  readonly selectedContextualFragmentIds: ReadonlySet<FragmentId>;
  readonly previewDirectFragmentIds: ReadonlySet<FragmentId>;
  readonly previewContextualFragmentIds: ReadonlySet<FragmentId>;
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
    selectedDirectFragmentIds,
    selectedContextualFragmentIds,
    previewDirectFragmentIds,
    previewContextualFragmentIds,
    hoveredFragmentId,
    isSelectionOrigin,
    onFragmentClick,
    onFragmentHover,
    onFragmentKeyboardPreview,
  } = props;
  const content = useMemo(() => projectEditorTextContent(sourceContent), [sourceContent]);
  const [editorView, setEditorView] = useState<EditorView | null>(null);
  const keyboardHintId = useId();
  const relationSummaryId = useId();
  const representationLabel = props.title ?? props.stage;
  const mappedFragments = useMemo(
    () => new Set(content.fragmentMappings.map((mapping) => mapping.fragmentId)),
    [content],
  );
  const relationSummary = useMemo(() => {
    const countMapped = (fragmentIds: ReadonlySet<FragmentId>): number =>
      [...fragmentIds].filter((fragmentId) => mappedFragments.has(fragmentId)).length;
    const directCount = countMapped(selectedDirectFragmentIds);
    const contextualCount = countMapped(selectedContextualFragmentIds);
    const previewDirectCount = countMapped(previewDirectFragmentIds);
    const previewContextualCount = countMapped(previewContextualFragmentIds);
    if (directCount + contextualCount + previewDirectCount + previewContextualCount === 0) {
      return "";
    }
    return `In this representation: ${directCount} directly related fragments, ${contextualCount} contextually related fragments. Preview: ${previewDirectCount} direct, ${previewContextualCount} contextual.`;
  }, [
    mappedFragments,
    selectedDirectFragmentIds,
    selectedContextualFragmentIds,
    previewDirectFragmentIds,
    previewContextualFragmentIds,
  ]);
  const keyboardExtension = useMemo(
    () => [
      EditorView.contentAttributes.of({
        tabindex: "0",
        "aria-label": representationLabel,
        "aria-describedby": `${keyboardHintId} ${relationSummaryId}`,
      }),
      fragmentKeyboardNavigation(
        content,
        onFragmentClick,
        representationLabel,
        onFragmentKeyboardPreview,
        props.fragmentDepths,
      ),
    ],
    [
      content,
      onFragmentClick,
      onFragmentKeyboardPreview,
      representationLabel,
      keyboardHintId,
      relationSummaryId,
      props.fragmentDepths,
    ],
  );

  /**
   * Caches the click and hover interaction extension and its fragment range index.
   * It is recreated only when the content or interaction callbacks change.
   */
  const interactionExtension: Extension = useMemo(
    () =>
      fragmentInteractionExtension(content, onFragmentClick, onFragmentHover, props.fragmentDepths),
    [content, onFragmentClick, onFragmentHover, props.fragmentDepths],
  );

  // Fragment types determine whether a range highlights characters or a binary address line number.
  const highlightExtension = useMemo(
    () => fragmentHighlightExtension(content, props.fragmentById),
    [content, props.fragmentById],
  );

  // Send updated selection, preview, and hover sets without replacing the extensions.
  useEffect(() => {
    if (editorView !== null && editorView.state.field(highlightExtension, false) !== undefined) {
      editorView.dispatch({
        effects: [
          setFragmentHighlights.of({
            selectedDirectFragmentIds,
            selectedContextualFragmentIds,
            previewDirectFragmentIds,
            previewContextualFragmentIds,
            hoveredFragmentId: hoveredFragmentId ?? null,
          }),
          setKeyboardFragmentRelations.of({
            selectedDirectFragmentIds,
            selectedContextualFragmentIds,
            previewDirectFragmentIds,
            previewContextualFragmentIds,
          }),
        ],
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
  const syntaxExtension: Extension = useMemo(
    () => representationSyntaxExtension(props.stage, content.text),
    [props.stage, content.text],
  );

  /**
   * Combines extensions into the configuration passed to CodeMirror.
   */
  const extensions: Extension[] = useMemo(
    () => [
      syntaxExtension,
      interactionExtension,
      keyboardExtension,
      highlightExtension,
      sourceFocusExtension,
      optimizationChangeExtension,
      preventTextSelectionExtension,
    ],
    [
      syntaxExtension,
      interactionExtension,
      keyboardExtension,
      highlightExtension,
      sourceFocusExtension,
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
      <div id={keyboardHintId} className="ui-accessible-text">
        Left and right: fragments. Up and down: nearest fragment on the next mapped line. Space:
        select. Page Up and Page Down: scroll vertically. Alt and Page Up or Page Down: scroll
        horizontally.
      </div>
      <div id={relationSummaryId} className="ui-accessible-text">
        {relationSummary}
      </div>
    </div>
  );
}
