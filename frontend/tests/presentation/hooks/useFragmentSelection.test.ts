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
    expect(result.current.highlights.keyboardTargetFor(representationId)).toBeNull();
    act(() => result.current.onFragmentKeyboardPreview(secondFragmentId));
    expect(result.current.highlights.keyboardTargetFor(representationId)).toBe(secondFragmentId);
    expect(result.current.highlights.previewFragmentId).toBe(secondFragmentId);
    expect(result.current.highlights.hoveredFragmentId).toBe(secondFragmentId);
    act(() => result.current.onFragmentHover(null));
    expect(result.current.highlights.previewFragmentId).toBe(secondFragmentId);
    expect(result.current.highlights.keyboardTargetFor(representationId)).toBe(secondFragmentId);
    act(() => result.current.onFragmentHover(firstFragmentId));
    expect(result.current.highlights.keyboardTargetFor(representationId)).toBeNull();
    expect(result.current.highlights.previewFragmentId).toBe(firstFragmentId);
    act(() => result.current.onFragmentHover(null));
    expect(result.current.highlights.previewFragmentId).toBeNull();
    act(() => result.current.onFragmentKeyboardPreview(secondFragmentId));
    act(() => result.current.onFragmentKeyboardPreview(null));
    expect(result.current.highlights.keyboardTargetFor(representationId)).toBeNull();
  });
});
