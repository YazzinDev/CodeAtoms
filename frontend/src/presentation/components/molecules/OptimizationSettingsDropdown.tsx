import { useEffect, useRef, useState } from "react";
import { OptimizationRule } from "../../../domain/model/compilation/OptimizationStep";
import { Button } from "../atoms/Button";
import { Checkbox } from "../atoms/Checkbox";
import "./OptimizationSettingsDropdown.css";

const OPTIMIZATION_CHOICES: readonly { rule: OptimizationRule; label: string }[] = [
  { rule: OptimizationRule.CONSTANT_FOLDING, label: "Constant Folding" },
  { rule: OptimizationRule.CONSTANT_PROPAGATION, label: "Constant Propagation" },
  { rule: OptimizationRule.UNREACHABLE_CODE_ELIMINATION, label: "Dead Code Elimination" },
  { rule: OptimizationRule.DEAD_ASSIGNMENT_ELIMINATION, label: "Dead Assignment Elimination" },
];

interface OptimizationSettingsDropdownProps {
  readonly selectedOptimizationRules: readonly OptimizationRule[];
  readonly currentSourceCount: number;
  readonly isCompiling: boolean;
  readonly hasUnappliedOptimizationRules: boolean;
  readonly onSelectOptimizationRules: (rules: readonly OptimizationRule[]) => void;
  readonly onApplyOptimizationRules: () => Promise<void>;
}

/** Checkbox edits remain a draft until Apply recompiles the current source project. */
export function OptimizationSettingsDropdown(props: OptimizationSettingsDropdownProps) {
  const dropdownRef = useRef<HTMLDetailsElement>(null);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  useEffect(() => {
    // Panel visibility is synchronized after trace effects because it determines the pointer target.
    if (dropdownRef.current) {
      dropdownRef.current.open = isDropdownOpen;
    }
  }, [isDropdownOpen]);
  useEffect(() => {
    /** Clicking outside dismisses the panel without changing the draft selection. */
    function closeOutsideDropdown(pointerEvent: PointerEvent): void {
      const dropdown = dropdownRef.current;
      if (
        dropdown &&
        pointerEvent.target instanceof Node &&
        !dropdown.contains(pointerEvent.target)
      ) {
        setIsDropdownOpen(false);
      }
    }
    document.addEventListener("pointerdown", closeOutsideDropdown);
    return () => document.removeEventListener("pointerdown", closeOutsideDropdown);
  }, []);

  return (
    <details
      className="optimization-settings"
      ref={dropdownRef}
      onKeyDown={(keyboardEvent) => {
        // Escape returns focus to the trigger so keyboard users can leave the panel.
        if (keyboardEvent.key === "Escape") {
          setIsDropdownOpen(false);
          keyboardEvent.currentTarget.querySelector("summary")?.focus();
          keyboardEvent.stopPropagation();
        }
      }}
    >
      <summary
        className="ui-button ui-button--toolbar"
        onClick={(clickEvent) => {
          // React state controls panel visibility for both pointer and keyboard actions.
          clickEvent.preventDefault();
          setIsDropdownOpen((wasDropdownOpen) => !wasDropdownOpen);
        }}
      >
        Optimizations
        <svg
          className="optimization-settings__arrow"
          width="14"
          height="14"
          viewBox="0 0 16 16"
          aria-hidden="true"
          focusable="false"
        >
          <path
            d="m4 6 4 4 4-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </summary>
      <div className="optimization-settings__panel">
        <fieldset>
          <legend className="optimization-settings__accessible-text">Enabled optimizations</legend>
          {OPTIMIZATION_CHOICES.map(({ rule, label }) => (
            <label key={rule}>
              <Checkbox
                checked={props.selectedOptimizationRules.includes(rule)}
                onChange={(changeEvent) => {
                  const selectedRules = changeEvent.target.checked
                    ? [...props.selectedOptimizationRules, rule]
                    : props.selectedOptimizationRules.filter(
                        (selectedRule) => selectedRule !== rule,
                      );
                  props.onSelectOptimizationRules(selectedRules);
                }}
              />
              {label}
            </label>
          ))}
        </fieldset>
        <span className="optimization-settings__accessible-text" role="status">
          {props.hasUnappliedOptimizationRules ? "Changes not applied" : ""}
        </span>
        <Button
          className="optimization-settings__apply"
          title={
            props.currentSourceCount === 0
              ? "Open JACK files to apply optimizations"
              : "Apply to all current JACK files"
          }
          disabled={props.currentSourceCount === 0 || props.isCompiling}
          onClick={async () => {
            await props.onApplyOptimizationRules();
            const dropdown = dropdownRef.current;
            // Restore focus only if the user has not already dismissed the menu while compiling.
            if (dropdown?.open) {
              dropdown.querySelector("summary")?.focus();
            }
            setIsDropdownOpen(false);
          }}
        >
          Apply
        </Button>
      </div>
    </details>
  );
}
