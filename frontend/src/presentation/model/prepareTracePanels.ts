import {
  belongsToTraceTab,
  selectMainViewRepresentations,
  type TraceTab,
} from "../../application/services/TraceTabService";
import { resolveRepresentationFragments } from "../../application/services/TraceFocusService";
import type { CompilationTrace } from "../../domain/model/compilation/CompilationTrace";
import type { FragmentId } from "../../domain/model/fragment/FragmentId";
import type { Representation } from "../../domain/model/representation/Representation";
import type { RepresentationId } from "../../domain/model/representation/RepresentationId";
import type { TextContent } from "../../domain/model/representation/content/TextContent";
import type { GraphIndices } from "../../domain/services/GraphIndices";
import { projectEditorTextContent } from "../codemirror/content/projectEditorTextContent";
import { buildSourceFileDecorations } from "../codemirror/highlighting/sourceFileFocusExtension";
import type { DecorationSet } from "@codemirror/view";

export interface RepresentationChoice {
  readonly value: RepresentationId;
  readonly label: string;
  readonly representation: Representation;
}

export interface SourceFocus {
  readonly ownedFragmentIds: ReadonlySet<FragmentId>;
  readonly textDecorations?: DecorationSet;
}

export interface PreparedSourceTab {
  readonly choices: readonly RepresentationChoice[];
  readonly focusByRepresentationId: ReadonlyMap<RepresentationId, SourceFocus>;
}

interface PreparedTracePanels {
  readonly choices: readonly RepresentationChoice[];
  readonly sourceTabs: ReadonlyMap<string, PreparedSourceTab>;
}

/** Prepares the panel list and the focus of shared output for every source tab in one trace. */
export function prepareTracePanels(
  trace: CompilationTrace,
  traceTabs: readonly TraceTab[],
  graphIndices: GraphIndices,
): PreparedTracePanels {
  const choices = selectMainViewRepresentations(trace).map((representation) => ({
    value: representation.id,
    label: representation.displayName,
    representation,
  }));
  const sharedTextById = new Map<RepresentationId, TextContent>();
  for (const { representation } of choices) {
    // All tabs must use the same editor offsets, including for documents with CRLF line endings.
    if (representation.sources.length > 1 && "text" in representation.content) {
      sharedTextById.set(representation.id, projectEditorTextContent(representation.content));
    }
  }

  const sourceTabs = new Map<string, PreparedSourceTab>();
  for (const traceTab of traceTabs) {
    // Comparisons have their own before and after panels.
    if (traceTab.optimizationSourceFile === undefined) {
      const tabChoices = choices.filter(({ representation }) =>
        belongsToTraceTab(representation, traceTab),
      );
      sourceTabs.set(
        traceTab.key,
        prepareSourceTab(traceTab, tabChoices, sharedTextById, graphIndices),
      );
    }
  }
  return { choices, sourceTabs };
}

/** Saves the file's fragment IDs for trees and the corresponding text decorations for editors. */
function prepareSourceTab(
  traceTab: TraceTab,
  choices: readonly RepresentationChoice[],
  sharedTextById: ReadonlyMap<RepresentationId, TextContent>,
  graphIndices: GraphIndices,
): PreparedSourceTab {
  const focusByRepresentationId = new Map<RepresentationId, SourceFocus>();
  const sharedChoices = choices.filter(({ representation }) => representation.sources.length > 1);
  // File-specific panels already show only the selected source.
  if (sharedChoices.length === 0) {
    return { choices, focusByRepresentationId };
  }
  const fileRepresentations = traceTab.representations.filter(
    (representation) => representation.sources.length === 1,
  );
  const ownedFragmentIds = resolveRepresentationFragments(fileRepresentations, graphIndices);
  for (const { representation } of sharedChoices) {
    const sharedText = sharedTextById.get(representation.id);
    // Shared trees use fragment IDs directly. Text editors also need source ranges.
    focusByRepresentationId.set(representation.id, {
      ownedFragmentIds,
      textDecorations: sharedText && buildSourceFileDecorations(sharedText, ownedFragmentIds),
    });
  }
  return { choices, focusByRepresentationId };
}
