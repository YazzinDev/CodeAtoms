import type { ReactNode } from "react";
import { SvgIcon } from "../atoms/SvgIcon";
import arrowKeysIcon from "../../assets/icons/navigation/arrow-keys.svg";
import leftClickIcon from "../../assets/icons/navigation/left-click.svg";
import spaceKeyIcon from "../../assets/icons/navigation/space-key.svg";
import tabKeyIcon from "../../assets/icons/navigation/tab-key.svg";
import "./KeyboardControls.css";

interface ShortcutProps {
  readonly keys: ReactNode;
  readonly name: string;
  readonly children: ReactNode;
}

function Shortcut({ keys, name, children }: ShortcutProps) {
  return (
    <div className="keyboard-controls__item">
      <dt>
        <span className="keyboard-controls__keys" aria-hidden="true">
          {keys}
        </span>
        <strong className="ui-accessible-text">{name}</strong>
      </dt>
      <dd>{children}</dd>
    </div>
  );
}

const tabKey = (
  <kbd>
    <SvgIcon iconUrl={tabKeyIcon} size={14} />
    Tab
  </kbd>
);

/** Lists the explorer controls in navigation, selection and scrolling order. */
export function KeyboardControls() {
  return (
    <dl className="keyboard-controls">
      <Shortcut keys={tabKey} name="Tab">
        Move focus to the next element.
      </Shortcut>
      <Shortcut
        keys={
          <>
            <kbd>Shift</kbd> + {tabKey}
          </>
        }
        name="Shift + Tab"
      >
        Move focus to the previous element.
      </Shortcut>
      <Shortcut
        keys={
          <kbd>
            <SvgIcon iconUrl={arrowKeysIcon} size={14} />
            Arrow keys
          </kbd>
        }
        name="Arrow keys"
      >
        Navigate fragments, tabs or list items.
      </Shortcut>
      <Shortcut
        keys={
          <>
            <kbd>
              <SvgIcon iconUrl={leftClickIcon} size={14} />
              Left click
            </kbd>{" "}
            /{" "}
            <kbd>
              <SvgIcon iconUrl={spaceKeyIcon} size={14} />
              Space
            </kbd>
          </>
        }
        name="Left click / Space"
      >
        Select a fragment.
      </Shortcut>
      <Shortcut keys={<kbd>Esc</kbd>} name="Escape">
        Leave fragment navigation. Press again to clear the selection.
      </Shortcut>
      <Shortcut
        keys={
          <>
            <kbd>Home</kbd> / <kbd>End</kbd>
          </>
        }
        name="Home / End"
      >
        Go to the first or last tab or list item.
      </Shortcut>
      <Shortcut keys={<kbd>Del</kbd>} name="Delete">
        Close the tab or hide the representation.
      </Shortcut>
      <Shortcut
        keys={
          <>
            <kbd>PgUp</kbd> / <kbd>PgDn</kbd>
          </>
        }
        name="Page Up / Page Down"
      >
        Scroll up or down.
      </Shortcut>
      <Shortcut
        keys={
          <>
            <kbd>Alt</kbd> + <kbd>PgUp</kbd>
          </>
        }
        name="Alt + Page Up"
      >
        Scroll left.
      </Shortcut>
      <Shortcut
        keys={
          <>
            <kbd>Alt</kbd> + <kbd>PgDn</kbd>
          </>
        }
        name="Alt + Page Down"
      >
        Scroll right.
      </Shortcut>
    </dl>
  );
}
