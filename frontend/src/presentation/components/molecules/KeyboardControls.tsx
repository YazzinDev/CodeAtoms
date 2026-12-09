import { SvgIcon } from "../atoms/SvgIcon";
import arrowKeysIcon from "../../assets/icons/navigation/arrow-keys.svg";
import leftClickIcon from "../../assets/icons/navigation/left-click.svg";
import spaceKeyIcon from "../../assets/icons/navigation/space-key.svg";
import tabKeyIcon from "../../assets/icons/navigation/tab-key.svg";
import "./KeyboardControls.css";

/** Shows the explorer's mouse and keyboard controls. */
export function KeyboardControls() {
  return (
    <div className="keyboard-controls" aria-label="Controls">
      <span className="keyboard-controls__item">
        <span className="keyboard-controls__key">
          <SvgIcon iconUrl={arrowKeysIcon} size={14} />
        </span>
        <span>
          <span className="keyboard-controls__label">Arrow keys</span>: Navigate
        </span>
      </span>
      <span className="keyboard-controls__item">
        <span className="keyboard-controls__key">
          <SvgIcon iconUrl={leftClickIcon} size={14} />
        </span>
        <span>/</span>
        <span className="keyboard-controls__key">
          <SvgIcon iconUrl={spaceKeyIcon} size={14} />
        </span>
        <span>
          <span className="keyboard-controls__label">Left click / Space</span>: Select
        </span>
      </span>
      <span className="keyboard-controls__item">
        <kbd className="keyboard-controls__key keyboard-controls__key--text">Esc</kbd>
        <span>Leave fragment / Clear selection</span>
      </span>
      <span className="keyboard-controls__item">
        <kbd className="keyboard-controls__key keyboard-controls__key--text">Del</kbd>
        <span>Hide representation / Close tab</span>
      </span>
      <span className="keyboard-controls__item">
        <kbd className="keyboard-controls__key keyboard-controls__key--text">Alt</kbd>
        <span>+</span>
        <kbd className="keyboard-controls__key keyboard-controls__key--text">PgUp</kbd>
        <span>/</span>
        <kbd className="keyboard-controls__key keyboard-controls__key--text">PgDn</kbd>
        <span>
          <span className="keyboard-controls__label">Alt + Page keys</span>: Scroll horizontally /
          Switch representation
        </span>
      </span>
      <span className="keyboard-controls__item">
        <kbd className="keyboard-controls__key keyboard-controls__key--text">PgUp</kbd>
        <span>/</span>
        <kbd className="keyboard-controls__key keyboard-controls__key--text">PgDn</kbd>
        <span>
          <span className="keyboard-controls__label">Page keys</span>: Scroll vertically
        </span>
      </span>
      <span className="keyboard-controls__item">
        <span className="keyboard-controls__key">
          <SvgIcon iconUrl={tabKeyIcon} size={14} />
        </span>
        <span>
          <span className="keyboard-controls__label">Tab</span>: Change focus
        </span>
      </span>
    </div>
  );
}
