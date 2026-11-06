// @vitest-environment jsdom
import type { ComponentProps } from "react";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CompilerExplorerPage } from "../../../../src/presentation/components/pages/CompilerExplorerPage";
import type { RepresentationPanel } from "../../../../src/presentation/components/organisms/representation-panel/RepresentationPanel";
import { osModuleTrace } from "../../../fixtures/live-compilation/compilationTraces";
import { stubResizeObserver } from "../../support/resizeObserver";

vi.mock(
  import("../../../../src/presentation/components/organisms/representation-panel/RepresentationPanel"),
  () => ({
    RepresentationPanel: (props: ComponentProps<typeof RepresentationPanel>) => (
      <section aria-label={props.representation.stage}>
        {props.representation.fragments
          .filter((fragment) => ["H_78", "B_1798"].includes(fragment.id))
          .map((fragment) => (
            <button
              key={fragment.id}
              aria-label={`Select ${fragment.id}`}
              aria-pressed={props.selectedDirectFragmentIds.has(fragment.id)}
              onClick={(clickEvent) => {
                clickEvent.stopPropagation();
                props.onFragmentClick(fragment.id, props.representation.id);
              }}
            />
          ))}
      </section>
    ),
  }),
);

beforeEach(() => {
  stubResizeObserver();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Machine fragment tab navigation", () => {
  it.each(["H_78", "B_1798"])(
    "reopens the owning source tab and preserves the selected fragment %s",
    (fragmentId) => {
      // Arrange
      const view = render(<CompilerExplorerPage trace={osModuleTrace()} />);
      fireEvent.click(view.getByRole("button", { name: "Close Helper.jack tab" }));
      expect(view.getByRole("tab", { name: "Math (OS)" }).getAttribute("aria-selected")).toBe(
        "true",
      );

      // Act
      fireEvent.click(view.getByRole("button", { name: `Select ${fragmentId}` }));

      // Assert
      expect(view.getByRole("tab", { name: "Helper.jack" }).getAttribute("aria-selected")).toBe(
        "true",
      );
      expect(
        view.getByRole("button", { name: `Select ${fragmentId}` }).getAttribute("aria-pressed"),
      ).toBe("true");
    },
  );
});
