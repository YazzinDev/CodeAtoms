// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { buildGraphIndices } from "../../../../src/domain/services/GraphIndexBuilder";
import { FragmentSelectionStatus } from "../../../../src/presentation/components/molecules/FragmentSelectionStatus";
import { controlFlowTrace } from "../../../fixtures/live-compilation/compilationTraces";

afterEach(cleanup);

describe("fragment selection announcement", () => {
  it("announces the selected fragment and related counts without counting the origin as a relation", () => {
    const graphIndices = buildGraphIndices(controlFlowTrace());
    const [selectedFragmentId, relatedFragmentId, contextualFragmentId] = [
      ...graphIndices.fragmentById.keys(),
    ];
    const view = render(
      <FragmentSelectionStatus
        selectedFragmentId={selectedFragmentId}
        graphIndices={graphIndices}
        relatedFragments={{
          directFragmentIds: new Set([selectedFragmentId, relatedFragmentId]),
          contextualFragmentIds: new Set([contextualFragmentId]),
        }}
      />,
    );
    const liveRegion = view.container.querySelector('[aria-live="polite"]')!;
    expect(liveRegion.textContent).toContain("selected.");
    expect(liveRegion.textContent).toContain("1 directly related fragment.");
    expect(liveRegion.textContent).toContain("1 contextually related fragment.");
    view.rerender(
      <FragmentSelectionStatus
        selectedFragmentId={null}
        graphIndices={graphIndices}
        relatedFragments={{ directFragmentIds: new Set(), contextualFragmentIds: new Set() }}
      />,
    );
    expect(liveRegion.textContent).toBe("");
  });
});
