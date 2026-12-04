import type { FragmentId } from "../../domain/model/fragment/FragmentId";
import type { Fragment } from "../../domain/model/fragment/Fragment";
import type { Representation } from "../../domain/model/representation/Representation";
import type { TextContent } from "../../domain/model/representation/content/TextContent";
import type { TreeNode } from "../../domain/model/representation/content/TreeNode";
import { projectEditorTextContent } from "../codemirror/content/projectEditorTextContent";
import { resolveFragmentNavigationMappings } from "../codemirror/content/resolveFragmentNavigationMappings";
import {
  describeTextFragment,
  describeTreeFragment,
  fallbackFragmentLabel,
} from "./fragmentSpeechLabels";

/** Builds the accessible labels shared by navigation and selection for a trace. */
export function buildFragmentLabels(
  representations: readonly Representation[],
): ReadonlyMap<FragmentId, string> {
  const labelByFragmentId = new Map<FragmentId, string>();
  for (const representation of representations) {
    // Every fragment has a label even when its content has no displayed range or node.
    for (const fragment of representation.fragments) {
      labelByFragmentId.set(fragment.id, fallbackFragmentLabel);
    }

    // Text labels use speech rules, while tree labels use the visible node names.
    if ("root" in representation.content) {
      indexTreeLabels(representation.content.root, labelByFragmentId);
    } else {
      indexTextLabels(representation.content, representation.fragments, labelByFragmentId);
    }
  }
  return labelByFragmentId;
}

function indexTreeLabels(root: TreeNode, labelByFragmentId: Map<FragmentId, string>): void {
  const pendingNodes = [root];
  while (pendingNodes.length > 0) {
    const node = pendingNodes.pop()!;
    labelByFragmentId.set(node.fragmentId, describeTreeFragment(node.label));
    for (const child of node.children) {
      pendingNodes.push(child);
    }
  }
}

function indexTextLabels(
  sourceContent: TextContent,
  fragments: readonly Fragment[],
  labelByFragmentId: Map<FragmentId, string>,
): void {
  const content = projectEditorTextContent(sourceContent);
  const firstRangeByFragmentId = new Map(
    resolveFragmentNavigationMappings(content).map((mapping) => [
      mapping.fragmentId,
      mapping.ranges[0],
    ]),
  );
  for (const fragment of fragments) {
    labelByFragmentId.set(
      fragment.id,
      describeTextFragment(fragment.type, () => {
        const range = firstRangeByFragmentId.get(fragment.id);
        return range ? content.text.slice(range.startOffset, range.endOffset + 1) : "";
      }),
    );
  }
}
