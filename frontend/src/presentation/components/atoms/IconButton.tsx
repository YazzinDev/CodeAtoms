import type { ComponentProps } from "react";
import { Button } from "./Button";
import "./IconButton.css";

interface IconButtonProps extends Omit<
  ComponentProps<typeof Button>,
  "aria-label" | "aria-labelledby"
> {
  readonly label: string;
  readonly shape?: "round" | "square";
}

/** Gives symbol-only buttons a shared shape and a readable name. */
export function IconButton({
  label,
  shape = "round",
  className = "",
  ...buttonProps
}: IconButtonProps) {
  return (
    <Button
      {...buttonProps}
      aria-label={label}
      className={`ui-icon-button ui-icon-button--${shape} ${className}`.trim()}
    />
  );
}
