// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { buildGraphIndices } from "../../../src/domain/services/GraphIndexBuilder";
import { useFragmentSelection } from "../../../src/presentation/hooks/useFragmentSelection";
import { controlFlowTrace } from "../../fixtures/live-compilation/compilationTraces";

describe("fragment keyboard preview", () => {
  it("keeps keyboard preview when the pointer exits and lets pointer movement take over", () => {
    const graphIndices = buildGraphIndices(controlFlowTrace());
    const [firstFragmentId, secondFragmentId] = [...graphIndices.fragmentById.keys()];
    const representationId = graphIndices.representationByFragmentId.get(secondFragmentId)!.id;
    const { result } = renderHook(() => useFragmentSelection(graphIndices));
    act(() => result.current.onFragmentHover(firstFragmentId));
    expect(result.current.keyboardTargetFor(representationId)).toBeNull();
    act(() => result.current.onFragmentKeyboardPreview(secondFragmentId));
    expect(result.current.keyboardTargetFor(representationId)).toBe(secondFragmentId);
    expect(result.current.previewFragmentId).toBe(secondFragmentId);
    expect(result.current.hoveredFragmentId).toBe(secondFragmentId);
    act(() => result.current.onFragmentHover(null));
    expect(result.current.previewFragmentId).toBe(secondFragmentId);
    expect(result.current.keyboardTargetFor(representationId)).toBe(secondFragmentId);
    act(() => result.current.onFragmentHover(firstFragmentId));
    expect(result.current.keyboardTargetFor(representationId)).toBeNull();
    expect(result.current.previewFragmentId).toBe(firstFragmentId);
    act(() => result.current.onFragmentHover(null));
    expect(result.current.previewFragmentId).toBeNull();
    act(() => result.current.onFragmentKeyboardPreview(secondFragmentId));
    act(() => result.current.onFragmentKeyboardPreview(null));
    expect(result.current.keyboardTargetFor(representationId)).toBeNull();
  });
});
