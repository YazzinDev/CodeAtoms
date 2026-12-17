// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AstFragmentType } from "../../../../src/domain/model/fragment/AstFragmentType";
import { JackFragmentType } from "../../../../src/domain/model/fragment/JackFragmentType";
import { buildGraphIndices } from "../../../../src/domain/services/GraphIndexBuilder";
import { buildFragmentLabels } from "../../../../src/presentation/model/buildFragmentLabels";
import { FragmentSelectionStatus } from "../../../../src/presentation/components/molecules/FragmentSelectionStatus";
import { controlFlowTrace } from "../../../fixtures/live-compilation/compilationTraces";

afterEach(cleanup);

describe("fragment selection announcement", () => {
  it("announces an AST selection with the visible tree label", () => {
    const trace = controlFlowTrace();
    const graphIndices = buildGraphIndices(trace);
    const labelByFragmentId = buildFragmentLabels(trace.representations);
    const ifFragment = [...graphIndices.fragmentById.values()].find(
      (fragment) => fragment.type === AstFragmentType.IF_STATEMENT_NODE,
    );
    if (!ifFragment) {
      throw new Error("Expected an AST if statement");
    }
    const view = render(
      <FragmentSelectionStatus
        parentByFragmentId={graphIndices.parentByFragmentId}
        selectedFragmentId={ifFragment.id}
        labelByFragmentId={labelByFragmentId}
      />,
    );
    expect(view.container.querySelector('[aria-live="polite"]')?.textContent).toBe(
      "If. Direct match.",
    );
  });

  it("announces the selected construct by type and clears the message on deselection", () => {
    const trace = controlFlowTrace();
    const graphIndices = buildGraphIndices(trace);
    const labelByFragmentId = buildFragmentLabels(trace.representations);
    const selectedFragment = [...graphIndices.fragmentById.values()].find(
      (fragment) => fragment.type === JackFragmentType.IF_STATEMENT,
    );
    if (!selectedFragment) {
      throw new Error("Expected an if statement");
    }
    const view = render(
      <FragmentSelectionStatus
        parentByFragmentId={graphIndices.parentByFragmentId}
        selectedFragmentId={selectedFragment.id}
        labelByFragmentId={labelByFragmentId}
      />,
    );

    const liveRegion = view.container.querySelector('[aria-live="polite"]')!;
    expect(liveRegion.textContent).toBe("If statement. Direct match.");
    view.rerender(
      <FragmentSelectionStatus
        parentByFragmentId={graphIndices.parentByFragmentId}
        selectedFragmentId={null}
        labelByFragmentId={labelByFragmentId}
      />,
    );
    expect(liveRegion.textContent).toBe("");
  });

  it.each([
    { type: JackFragmentType.LET_STATEMENT, description: "Assignment" },
    { type: JackFragmentType.RETURN_STATEMENT, description: "Return statement" },
    { type: JackFragmentType.VARIABLE_REFERENCE, description: "x" },
  ])(
    "announces the selected Jack fragment as $description with its relationship",
    ({ type, description }) => {
      const trace = controlFlowTrace();
      const graphIndices = buildGraphIndices(trace);
      const labelByFragmentId = buildFragmentLabels(trace.representations);
      const selectedFragment = [...graphIndices.fragmentById.values()].find(
        (fragment) => fragment.type === type,
      );
      if (!selectedFragment) {
        throw new Error(`Expected a fragment of type ${type}`);
      }
      const view = render(
        <FragmentSelectionStatus
          parentByFragmentId={graphIndices.parentByFragmentId}
          selectedFragmentId={selectedFragment.id}
          labelByFragmentId={labelByFragmentId}
        />,
      );

      expect(view.container.querySelector('[aria-live="polite"]')?.textContent).toBe(
        `${description}. Direct match.`,
      );
    },
  );
});
