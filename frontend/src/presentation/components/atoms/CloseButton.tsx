import type { MouseEventHandler } from "react";
import { IconButton } from "./IconButton";
import { SvgIcon } from "./SvgIcon";
import closeIconUrl from "../../assets/icons/controls/close.svg";
import "./CloseButton.css";

type CloseButtonProps =
  | {
      readonly insideTab: true;
      readonly label: string;
      readonly onClose: MouseEventHandler<HTMLSpanElement>;
    }
  | {
      readonly insideTab?: false;
      readonly label: string;
      readonly onClose: MouseEventHandler<HTMLButtonElement>;
      readonly tabIndex?: number;
    };

/** Gives close actions a consistent symbol and a readable name. */
export function CloseButton(props: CloseButtonProps) {
  const symbol = (
    <span className="ui-close-button__symbol">
      <SvgIcon iconUrl={closeIconUrl} size={12} />
    </span>
  );

  // The tab itself exposes Delete to keyboard users and cannot contain another button.
  if (props.insideTab) {
    return (
      <span
        className="ui-close-button"
        aria-hidden="true"
        title={props.label}
        onClick={props.onClose}
      >
        {symbol}
      </span>
    );
  }

  return (
    <IconButton
      appearance="plain"
      shape="square"
      className="ui-close-button"
      label={props.label}
      title={props.label}
      tabIndex={props.tabIndex}
      onClick={props.onClose}
    >
      {symbol}
    </IconButton>
  );
}
