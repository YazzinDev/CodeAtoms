import "./SelectionDropdownLabel.css";

interface SelectionDropdownLabelProps {
  readonly selectedLabel?: string;
  readonly sectionLabel?: string;
  readonly valuePrefix?: string;
  readonly placeholder?: string;
  readonly choiceLabels: readonly string[];
}

/** Provides the trigger text and reserves room for every value in a prefixed picker. */
export function SelectionDropdownLabel({
  selectedLabel,
  sectionLabel,
  valuePrefix,
  placeholder,
  choiceLabels,
}: SelectionDropdownLabelProps) {
  const valueLabel = selectedLabel ?? placeholder ?? "";
  const desktopLabel = valuePrefix ? `${valuePrefix}: ${valueLabel}` : valueLabel;
  const visibleLabel = valuePrefix ? desktopLabel : (sectionLabel ?? valueLabel);
  const measurementLabels = placeholder ? [...choiceLabels, placeholder] : choiceLabels;

  return (
    <span className={valuePrefix ? "selection-dropdown__value" : undefined}>
      {/* The compact header uses the desktop label to measure its full toolbar. */}
      <span data-desktop-label={desktopLabel}>{visibleLabel}</span>
      {valuePrefix &&
        Array.from(new Set(measurementLabels), (label) => (
          <span className="selection-dropdown__measure" aria-hidden="true" key={label}>
            {valuePrefix}: {label}
          </span>
        ))}
    </span>
  );
}
