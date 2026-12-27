import { useLayoutEffect, useState, type RefObject } from "react";
import type { ProjectedTreeNode } from "../../application/services/TreeRowProjectionService";

export interface TreeRowHorizontalBounds {
  readonly left: number;
  readonly right: number;
}

export type MeasureTreeRow = (row: ProjectedTreeNode) => TreeRowHorizontalBounds;

/** Measures icon and label bounds from the tree styles, including rows outside the viewport. */
export function useTreeHighlightLayout(
  viewportRef: RefObject<HTMLDivElement | null>,
): MeasureTreeRow | null {
  const [measureTreeRow, setMeasureTreeRow] = useState<MeasureTreeRow | null>(null);

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    const document = viewport?.ownerDocument;
    const window = document?.defaultView;
    // Server rendering and nonvisual environments have no canvas text metrics.
    if (!viewport || !document || !window?.CanvasRenderingContext2D) {
      return;
    }
    const canvas = document.createElement("canvas").getContext("2d");
    if (!canvas) {
      return;
    }

    let previousStyle = "";
    const updateLayout = () => {
      const style = window.getComputedStyle(viewport);
      const remSize = Number.parseFloat(window.getComputedStyle(document.documentElement).fontSize);
      const font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      const readLength = (property: string): number => {
        const value = style.getPropertyValue(property).trim();
        return Number.parseFloat(value) * (value.endsWith("rem") ? remSize : 1);
      };
      const rowPadding = readLength("--tree-row-inline-padding");
      const rootIndent = readLength("--tree-root-indent-width");
      const guideWidth = readLength("--tree-indent-width");
      const iconWidth = readLength("--tree-icon-width");
      const iconLabelGap = readLength("--tree-icon-label-gap");
      const labelPadding = readLength("--tree-label-inline-padding");
      const layoutStyle = [
        font,
        rowPadding,
        rootIndent,
        guideWidth,
        iconWidth,
        iconLabelGap,
        labelPadding,
      ].join("|");
      if (layoutStyle === previousStyle) {
        return;
      }

      previousStyle = layoutStyle;
      const labelWidths = new Map<string, number>();
      const labelOffset = iconWidth + iconLabelGap + 2 * labelPadding;
      const measureRow: MeasureTreeRow = ({ depth, node }) => {
        const left = rowPadding + (depth === 0 ? rootIndent : depth * guideWidth);
        // Labels use white-space: nowrap, which collapses spaces and line breaks.
        let labelWidth = labelWidths.get(node.label);
        if (labelWidth === undefined) {
          const label = node.label.replace(/[ \t\r\n\f]+/g, " ").replace(/^ | $/g, "");
          canvas.font = font;
          labelWidth = canvas.measureText(label).width;
          labelWidths.set(node.label, labelWidth);
        }
        return { left, right: left + labelOffset + labelWidth };
      };
      setMeasureTreeRow(() => measureRow);
    };

    const onFontsLoaded = () => {
      previousStyle = "";
      updateLayout();
    };
    const observer = new window.ResizeObserver(updateLayout);
    observer.observe(viewport);
    // Scaling the font changes the virtual row stack even when the viewport stays fixed.
    const rows = viewport.firstElementChild;
    if (rows) {
      observer.observe(rows);
    }
    document.fonts.addEventListener("loadingdone", onFontsLoaded);
    updateLayout();

    return () => {
      observer.disconnect();
      document.fonts.removeEventListener("loadingdone", onFontsLoaded);
    };
  }, [viewportRef]);

  return measureTreeRow;
}
