import type { ComponentProps } from "react";
import "./Checkbox.css";

/** Native checkbox semantics provide keyboard toggling and an announced checked state. */
export function Checkbox({ className = "", ...props }: Omit<ComponentProps<"input">, "type">) {
  return <input {...props} className={`ui-checkbox ${className}`.trim()} type="checkbox" />;
}
