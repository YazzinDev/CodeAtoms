import { useEffect, useId, useRef, useState } from "react";
import { IconButton } from "../atoms/IconButton";
import { SvgIcon } from "../atoms/SvgIcon";
import chevronDownIcon from "../../assets/icons/navigation/chevron-down.svg";
import { HighlightLegend } from "../molecules/HighlightLegend";
import { KeyboardControls } from "../molecules/KeyboardControls";
import "./ExplorerFooter.css";

interface ExplorerFooterProps {
  readonly showOptimizationChanges: boolean;
}

/** Shows the highlight legend and keyboard controls. */
export function ExplorerFooter({ showOptimizationChanges }: ExplorerFooterProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const footerRef = useRef<HTMLElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const contentId = useId();

  useEffect(() => {
    if (!isExpanded) {
      return;
    }
    const dismissOutside = (event: PointerEvent): void => {
      if (event.target instanceof Node && !footerRef.current?.contains(event.target)) {
        setIsExpanded(false);
      }
    };
    document.addEventListener("pointerdown", dismissOutside);
    return () => document.removeEventListener("pointerdown", dismissOutside);
  }, [isExpanded]);

  return (
    <footer
      ref={footerRef}
      className="compiler-explorer__footer"
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        if (event.key === "Escape" && isExpanded) {
          event.preventDefault();
          event.stopPropagation();
          setIsExpanded(false);
          toggleRef.current?.focus();
        }
      }}
    >
      <div id={contentId} className="compiler-explorer__footer-content" data-expanded={isExpanded}>
        <HighlightLegend showOptimizationChanges={showOptimizationChanges} />
        <KeyboardControls />
      </div>
      <IconButton
        ref={toggleRef}
        className="compiler-explorer__footer-toggle"
        label={
          isExpanded ? "Hide keyboard controls and legend" : "Show keyboard controls and legend"
        }
        aria-expanded={isExpanded}
        aria-controls={contentId}
        onClick={() => setIsExpanded((wasExpanded) => !wasExpanded)}
      >
        <SvgIcon className="compiler-explorer__footer-arrow" iconUrl={chevronDownIcon} size={16} />
      </IconButton>
    </footer>
  );
}
