import type { ComponentPropsWithRef } from "react";
import "./Button.css";

interface ButtonProps extends ComponentPropsWithRef<"button"> {
  readonly appearance?: "toolbar" | "restore" | "plain";
}

/** Native button props keep keyboard support available to every control. */
export function Button({
  appearance = "toolbar",
  className = "",
  type = "button",
  ...buttonProps
}: ButtonProps) {
  return (
    <button
      {...buttonProps}
      type={type}
      className={`ui-button ui-button--${appearance} ${className}`.trim()}
    />
  );
}
