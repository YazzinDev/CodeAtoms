import type { ComponentProps } from "react";
import { Button } from "./Button";
import "./DropdownItem.css";

/** A toolbar button that fills one row in the compact menu. */
export function DropdownItem({ className = "", ...props }: ComponentProps<typeof Button>) {
  return <Button {...props} className={`ui-dropdown-item ${className}`.trim()} />;
}
