import type { ReactNode } from "react";

interface DropdownGroupProps {
  readonly label: string;
  readonly children: ReactNode;
}

/** Groups related dropdown rows under a shared visual and accessible label. */
export function DropdownGroup({ label, children }: DropdownGroupProps) {
  return (
    <div className="ui-dropdown__group" role="group" aria-label={label}>
      <div className="ui-dropdown__group-label" aria-hidden="true">
        {label}
      </div>
      {children}
    </div>
  );
}
