import {
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { DropdownItem } from "../../atoms/DropdownItem";
import { IconButton } from "../../atoms/IconButton";
import { SvgIcon } from "../../atoms/SvgIcon";
import chevronDownIconUrl from "../../../assets/icons/navigation/chevron-down.svg";
import { DropdownLayoutContext } from "./DropdownLayoutContext";
import "./Dropdown.css";

interface DropdownProps {
  readonly label: string;
  readonly trigger: ReactNode;
  readonly triggerId?: string;
  readonly triggerKind?: "text" | "icon";
  readonly showHeading?: boolean;
  readonly disabled?: boolean;
  readonly children: (closeDropdown: () => void) => ReactNode;
}

/** Shows a menu below its button with mouse and keyboard controls. */
export function Dropdown({
  label,
  trigger,
  triggerId,
  triggerKind = "text",
  showHeading = true,
  disabled,
  children,
}: DropdownProps) {
  const dropdownLayout = useContext(DropdownLayoutContext);
  const isInline = dropdownLayout === "inline";
  const dropdownRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const showPanel: boolean = isDropdownOpen && !disabled;

  /** Closes the menu and returns keyboard focus to its button. */
  const closeDropdown = useCallback((): void => {
    if (panelRef.current !== null) {
      triggerRef.current?.focus();
    }
    setIsDropdownOpen(false);
  }, []);

  useLayoutEffect(() => {
    // Inline choices follow their button in the normal page layout.
    if (!showPanel || isInline) {
      return;
    }

    /** Places the menu below its button and keeps it inside the window. */
    function positionDropdown(): void {
      const triggerBounds = triggerRef.current?.getBoundingClientRect();
      const panel = panelRef.current;
      // Measure only when both the button and menu are on the page.
      if (!triggerBounds || !panel) {
        return;
      }
      const viewportMargin = 8;
      const panelTop = triggerBounds.bottom + 6;
      const maximumLeft = window.innerWidth - panel.getBoundingClientRect().width - viewportMargin;
      const left = Math.max(viewportMargin, Math.min(triggerBounds.left, maximumLeft));
      // Size the scrolling area before focus reveals the selected row.
      panel.style.setProperty("--dropdown-left", `${left}px`);
      panel.style.setProperty("--dropdown-top", `${panelTop}px`);
      panel.style.setProperty(
        "--dropdown-height",
        `${Math.max(0, window.innerHeight - panelTop - viewportMargin)}px`,
      );
    }

    positionDropdown();
    // Start at the selected choice when the menu represents a single selection.
    const initialFocus =
      panelRef.current?.querySelector<HTMLElement>('button[aria-pressed="true"]:enabled') ??
      panelRef.current?.querySelector<HTMLElement>("button:enabled, input:enabled");
    initialFocus?.focus();
    window.addEventListener("resize", positionDropdown);
    window.addEventListener("scroll", positionDropdown, true);
    return () => {
      window.removeEventListener("resize", positionDropdown);
      window.removeEventListener("scroll", positionDropdown, true);
    };
  }, [showPanel, isInline]);

  useEffect(() => {
    // Expanded header sections stay open while other controls are used.
    if (isInline) {
      return;
    }
    /** Closes the menu when clicking outside it, keeping focus on the clicked control. */
    function dismissOutsideDropdown(pointerEvent: PointerEvent): void {
      if (
        pointerEvent.target instanceof Node &&
        !dropdownRef.current?.contains(pointerEvent.target)
      ) {
        setIsDropdownOpen(false);
      }
    }
    document.addEventListener("pointerdown", dismissOutsideDropdown);
    return () => document.removeEventListener("pointerdown", dismissOutsideDropdown);
  }, [isInline]);

  /** Moves between enabled choices with arrow keys and closes the menu with Escape. */
  function handleDropdownKeyDown(keyboardEvent: KeyboardEvent<HTMLDivElement>): void {
    // Keep Escape from also affecting the rest of the page.
    if (keyboardEvent.key === "Escape" && showPanel) {
      keyboardEvent.preventDefault();
      keyboardEvent.stopPropagation();
      closeDropdown();
      return;
    }
    // Inline choices use the normal Tab order. Floating choices also support arrow keys.
    const key = keyboardEvent.key;
    const jumpToBoundary = showPanel && (key === "Home" || key === "End");
    if (isInline || (!jumpToBoundary && key !== "ArrowDown" && key !== "ArrowUp")) {
      return;
    }
    keyboardEvent.preventDefault();
    // Open the menu before moving focus to an option.
    if (!showPanel) {
      setIsDropdownOpen(true);
      return;
    }
    const focusTargets = Array.from(
      panelRef.current?.querySelectorAll<HTMLElement>("button:enabled, input:enabled") ?? [],
    );
    // There is nothing to focus when all options are disabled.
    if (focusTargets.length === 0) {
      return;
    }
    // Both endpoints are reachable without stepping through a long menu.
    if (jumpToBoundary) {
      focusTargets[key === "Home" ? 0 : focusTargets.length - 1].focus();
      return;
    }
    const focusedChoiceIndex = focusTargets.indexOf(document.activeElement as HTMLElement);
    const focusDirection = keyboardEvent.key === "ArrowDown" ? 1 : -1;
    // Move from the last option to the first, or from the first to the last.
    const nextChoiceIndex =
      (focusedChoiceIndex + focusDirection + focusTargets.length) % focusTargets.length;
    focusTargets[nextChoiceIndex].focus();
  }

  const triggerButtonProps: ComponentProps<typeof DropdownItem> = {
    ref: triggerRef,
    id: triggerId,
    disabled,
    className: "ui-dropdown__trigger",
    title: label,
    "aria-expanded": showPanel,
    "aria-controls": showPanel ? panelId : undefined,
    onClick: () => setIsDropdownOpen((wasDropdownOpen) => !wasDropdownOpen),
  };

  return (
    <div
      className={`ui-dropdown${isInline ? " ui-dropdown--inline" : ""}`}
      ref={dropdownRef}
      onKeyDown={handleDropdownKeyDown}
      onBlur={(focusEvent) => {
        // The Tab key can move focus outside the menu without a click.
        if (
          !isInline &&
          focusEvent.relatedTarget instanceof Node &&
          !focusEvent.currentTarget.contains(focusEvent.relatedTarget)
        ) {
          setIsDropdownOpen(false);
        }
      }}
    >
      {triggerKind === "icon" ? (
        <IconButton {...triggerButtonProps} shape="square" label={label}>
          <span className="ui-dropdown__label">{trigger}</span>
        </IconButton>
      ) : (
        <DropdownItem {...triggerButtonProps}>
          <span className="ui-dropdown__label">{trigger}</span>
          <SvgIcon className="ui-dropdown__arrow" iconUrl={chevronDownIconUrl} size={14} />
        </DropdownItem>
      )}
      {showPanel && (
        <div
          ref={panelRef}
          id={panelId}
          className="ui-dropdown__panel"
          role="group"
          aria-label={label}
        >
          {showHeading && !isInline && (
            <div className="ui-dropdown__group-label" aria-hidden="true">
              {label.replace(/:\s*$/, "")}
            </div>
          )}
          {/* Only event handlers call closeDropdown. */}
          {/* oxlint-disable-next-line react/refs */}
          {children(closeDropdown)}
        </div>
      )}
    </div>
  );
}
