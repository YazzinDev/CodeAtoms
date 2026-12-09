import type { MouseEventHandler } from "react";
import { IconButton } from "./IconButton";
import { SvgIcon } from "./SvgIcon";
import closeIconUrl from "../../assets/icons/controls/close.svg";
import "./CloseButton.css";

interface CloseButtonProps {
  readonly label: string;
  readonly className?: string;
  readonly onClose: MouseEventHandler<HTMLButtonElement>;
  readonly disabled?: boolean;
  readonly tabIndex?: number;
}

/** Gives close actions a consistent symbol and a readable name. */
export function CloseButton({
  label,
  className = "",
  onClose,
  disabled,
  tabIndex,
}: CloseButtonProps) {
  return (
    <IconButton
      appearance="plain"
      className={`ui-close-button ${className}`.trim()}
      label={label}
      title={label}
      disabled={disabled}
      tabIndex={tabIndex}
      onClick={onClose}
    >
      <span className="ui-close-button__symbol">
        <SvgIcon iconUrl={closeIconUrl} size={12} />
      </span>
    </IconButton>
  );
}
