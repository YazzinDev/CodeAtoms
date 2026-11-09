import type { OptimizationStep } from "../../../domain/model/compilation/OptimizationStep";
import { useId, useRef } from "react";
import type { KeyboardEvent } from "react";
import { OptimizationStepOption } from "../molecules/OptimizationStepOption";
import "./OptimizationStepList.css";

interface OptimizationStepListProps {
  readonly optimizationSteps: readonly OptimizationStep[];
  readonly selectedRelationId: string;
  readonly onSelectOptimizationStep: (relationId: string) => void;
}

/** Keeps the steps of one source file available while comparing their changes. */
export function OptimizationStepList({
  optimizationSteps,
  selectedRelationId,
  onSelectOptimizationStep,
}: OptimizationStepListProps) {
  const stepListRef = useRef<HTMLDivElement>(null);
  const stepListId = useId();
  const hintId = useId();
  const selectedStepIndex = optimizationSteps.findIndex(
    (optimizationStep) => optimizationStep.relationId === selectedRelationId,
  );

  const handleStepListKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    // Leave modified shortcuts available to the browser.
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
      return;
    }
    const stepDirection =
      event.key === "ArrowDown" || event.key === "ArrowRight"
        ? 1
        : event.key === "ArrowUp" || event.key === "ArrowLeft"
          ? -1
          : 0;
    // Leave other keys to their default behavior.
    if (stepDirection === 0) {
      return;
    }
    event.preventDefault();
    // Clamp navigation at the first and last available step.
    const targetStepIndex = Math.max(
      0,
      Math.min(optimizationSteps.length - 1, selectedStepIndex + stepDirection),
    );
    const targetStep = optimizationSteps[targetStepIndex];
    onSelectOptimizationStep(targetStep.relationId);

    const targetOption =
      event.currentTarget.querySelectorAll<HTMLElement>('[role="option"]')[targetStepIndex];
    const listBounds = event.currentTarget.getBoundingClientRect();
    const optionBounds = targetOption.getBoundingClientRect();
    // Keep the full four-pixel focus ring inside the scrollable list.
    if (optionBounds.top - 4 < listBounds.top) {
      event.currentTarget.scrollTop -= listBounds.top - optionBounds.top + 4;
    } else if (optionBounds.bottom + 4 > listBounds.bottom) {
      event.currentTarget.scrollTop += optionBounds.bottom - listBounds.bottom + 4;
    }
  };

  const selectStepWithPointer = (relationId: string): void => {
    onSelectOptimizationStep(relationId);
    stepListRef.current?.focus({ preventScroll: true });
  };

  return (
    <aside className="optimization-comparison__steps" aria-label="Optimization steps">
      <h2>Optimizations</h2>
      <div
        ref={stepListRef}
        role="listbox"
        aria-label="Optimization steps"
        aria-describedby={hintId}
        aria-activedescendant={`${stepListId}-step-${selectedStepIndex}`}
        tabIndex={0}
        className="optimization-comparison__step-list"
        onKeyDown={handleStepListKeyDown}
      >
        {optimizationSteps.map((optimizationStep, stepIndex) => (
          <OptimizationStepOption
            key={optimizationStep.relationId}
            optimizationStep={optimizationStep}
            stepNumber={stepIndex + 1}
            optionId={`${stepListId}-step-${stepIndex}`}
            isSelected={optimizationStep.relationId === selectedRelationId}
            onSelectOptimizationStep={selectStepWithPointer}
          />
        ))}
      </div>
      <p id={hintId} className="ui-accessible-text">
        Arrow keys: select an optimization step.
      </p>
    </aside>
  );
}
