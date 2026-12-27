import { useId, type RefObject } from "react";
import {
  CONTRAST_MODES,
  DEFAULT_EXPLORER_SETTINGS,
  FONT_SIZE_STEP,
  MAX_FONT_SIZE_PERCENT,
  MIN_FONT_SIZE_PERCENT,
  type ExplorerSettings,
} from "../../../application/model/ExplorerSettings";
import { explorerFocusTarget } from "../../interaction/explorerFocus";
import { Button } from "../atoms/Button";
import { Checkbox } from "../atoms/Checkbox";
import { CloseButton } from "../atoms/CloseButton";
import { IconButton } from "../atoms/IconButton";
import { SvgIcon } from "../atoms/SvgIcon";
import plusIcon from "../../assets/icons/controls/plus.svg";
import minusIcon from "../../assets/icons/controls/minus.svg";
import { SelectionDropdown } from "../molecules/dropdown/selection/SelectionDropdown";
import { KeyboardControls } from "../molecules/KeyboardControls";
import { DialogTemplate } from "../templates/DialogTemplate";
import "./ExplorerSettingsDialog.css";

export const SETTINGS_TITLE = "Settings & Shortcuts";

const CONTRAST_CHOICES = CONTRAST_MODES.map((mode) => ({ value: mode, label: mode }));

interface ExplorerSettingsDialogProps {
  readonly dialogRef: RefObject<HTMLDialogElement | null>;
  readonly settings: ExplorerSettings;
  readonly onChange: (settings: ExplorerSettings) => void;
}

/** Applies each preference immediately and keeps keyboard help in the same dialog. */
export function ExplorerSettingsDialog({
  dialogRef,
  settings,
  onChange,
}: ExplorerSettingsDialogProps) {
  const { fontSizePercent, contrast, autoScroll } = settings;
  const contrastId = useId();

  function restoreFocus() {
    // A resize can hide the original button while the dialog is open.
    if (
      dialogRef.current &&
      (document.activeElement === document.body || !document.activeElement?.checkVisibility())
    ) {
      explorerFocusTarget(dialogRef.current)?.focus();
    }
  }

  return (
    <DialogTemplate
      manualOpenRef={dialogRef}
      title={SETTINGS_TITLE}
      className="explorer-settings"
      onClose={restoreFocus}
      secondaryActions={
        <Button onClick={() => onChange(DEFAULT_EXPLORER_SETTINGS)}>Reset settings</Button>
      }
      actions={
        <form method="dialog">
          <Button type="submit" appearance="primary">
            Close
          </Button>
        </form>
      }
    >
      <CloseButton
        label="Close settings"
        onClose={(event) => {
          event.stopPropagation();
          dialogRef.current?.close();
        }}
      />
      <div className="explorer-settings__content">
        <section>
          <h3>Appearance</h3>
          <div className="explorer-settings__field">
            <span>Font size</span>
            <div className="explorer-settings__size" role="group" aria-label="Font size">
              <IconButton
                shape="square"
                label="Decrease font size"
                disabled={fontSizePercent <= MIN_FONT_SIZE_PERCENT}
                onClick={() =>
                  onChange({ ...settings, fontSizePercent: fontSizePercent - FONT_SIZE_STEP })
                }
              >
                <SvgIcon iconUrl={minusIcon} size={14} />
              </IconButton>
              <output>{fontSizePercent}%</output>
              <IconButton
                shape="square"
                label="Increase font size"
                disabled={fontSizePercent >= MAX_FONT_SIZE_PERCENT}
                onClick={() =>
                  onChange({ ...settings, fontSizePercent: fontSizePercent + FONT_SIZE_STEP })
                }
              >
                <SvgIcon iconUrl={plusIcon} size={14} />
              </IconButton>
            </div>
          </div>
          <div className="explorer-settings__field">
            <label htmlFor={contrastId}>
              Contrast<span className="ui-accessible-text"> {contrast}</span>
            </label>
            <SelectionDropdown
              inputId={contrastId}
              accessibleLabel="Contrast"
              value={contrast}
              choices={CONTRAST_CHOICES}
              onValueChange={(mode) => onChange({ ...settings, contrast: mode })}
            />
          </div>
        </section>
        <section>
          <h3>Navigation</h3>
          <label className="explorer-settings__field">
            Auto-scroll to matching fragments
            <Checkbox
              checked={autoScroll}
              onChange={(event) =>
                onChange({ ...settings, autoScroll: event.currentTarget.checked })
              }
            />
          </label>
        </section>
        <section>
          <h3>Keyboard shortcuts</h3>
          <KeyboardControls />
        </section>
      </div>
    </DialogTemplate>
  );
}
