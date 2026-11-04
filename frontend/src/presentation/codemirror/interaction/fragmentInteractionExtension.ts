import { ViewPlugin } from "@codemirror/view";
import type { EditorView } from "@codemirror/view";
import type { Extension } from "@uiw/react-codemirror";
import type { FragmentId } from "../../../domain/model/fragment/FragmentId";
import type { TextContent } from "../../../domain/model/representation/content/TextContent";
import { FragmentRangeIndex } from "../content/FragmentRangeIndex";

/**
 * Handles character-accurate pointer interactions (hover and click) in CodeMirror,
 * delegating visual presentation and highlighting entirely to the highlight extension.
 */
export function fragmentInteractionExtension(
  content: TextContent,
  onFragmentClick: (targetFragmentId: FragmentId) => void,
  onFragmentHover: (targetFragmentId: FragmentId | null) => void,
  fragmentDepths?: ReadonlyMap<FragmentId, number>,
): Extension {
  const rangeIndex: FragmentRangeIndex = new FragmentRangeIndex(content, fragmentDepths);

  // Each editor gets its own plugin instance. destroy() cleans up pending hover work.
  return ViewPlugin.define(
    (view) => {
      // These values persist between events for this editor.
      // They are not React state, so changing them does not trigger a render.
      let pendingFrame: number | null = null;
      let pointer: Pick<MouseEvent, "clientX" | "clientY"> | null = null;
      let hoveredFragmentId: FragmentId | null = null;

      const reportHoveredFragment = (nextHoveredFragmentId: FragmentId | null): void => {
        // Report only changes from the last fragment. Null ends the hover.
        if (nextHoveredFragmentId !== hoveredFragmentId) {
          hoveredFragmentId = nextHoveredFragmentId;
          onFragmentHover(nextHoveredFragmentId);
        }
      };

      // Cancel delayed lookups so they cannot report an outdated hover.
      const cancelPendingHoverLookup = (): void => {
        if (pendingFrame !== null) {
          cancelAnimationFrame(pendingFrame);
          pendingFrame = null;
        }
        pointer = null;
      };

      const findFragmentAtPointer = (
        position: Pick<MouseEvent, "clientX" | "clientY">,
      ): FragmentId | null => {
        const characterOffset = findCharacterOffsetAtPointer(view, position);
        if (characterOffset === undefined) {
          return null;
        }

        return rangeIndex.findMostSpecificFragmentIdAt(characterOffset) ?? null;
      };

      const pluginInstance = {
        handlePointerMove(event: MouseEvent): boolean {
          pointer = { clientX: event.clientX, clientY: event.clientY };
          if (pendingFrame === null) {
            // Run one lookup at the latest position before the next repaint.
            // The API is named for animations but here it batches mouse movements.
            pendingFrame = requestAnimationFrame(() => {
              pendingFrame = null;
              if (pointer !== null) {
                reportHoveredFragment(findFragmentAtPointer(pointer));
              }
            });
          }
          return false;
        },
        clearFragmentHover(): boolean {
          cancelPendingHoverLookup();
          reportHoveredFragment(null);
          return false;
        },
        handleFragmentClick(event: MouseEvent): boolean {
          // Resolve the current position synchronously, even if a hover frame is pending.
          cancelPendingHoverLookup();
          const targetFragmentId = findFragmentAtPointer(event);
          reportHoveredFragment(targetFragmentId);
          if (targetFragmentId !== null) {
            // Valid fragment clicks must not reach the document's deselection handler.
            event.stopPropagation();
            onFragmentClick(targetFragmentId);
          }
          return false;
        },
        destroy(): void {
          cancelPendingHoverLookup();
          reportHoveredFragment(null);
        },
      };

      return pluginInstance;
    },
    {
      // Connect browser events to plugin methods. CodeMirror sets this to the plugin instance.
      eventHandlers: {
        mousemove(event) {
          return this.handlePointerMove(event);
        },
        mouseleave() {
          return this.clearFragmentHover();
        },
        scroll() {
          return this.clearFragmentHover();
        },
        click(event) {
          return this.handleFragmentClick(event);
        },
      },
    },
  );
}

/**
 * Resolves pointer coordinates to an actual character offset,
 * ignoring positions outside rendered text.
 */
function findCharacterOffsetAtPointer(
  view: EditorView,
  event: Pick<MouseEvent, "clientX" | "clientY">,
): number | undefined {
  // Finds the nearest document position and the character side closest to the click.
  const position = view.posAndSideAtCoords({
    x: event.clientX,
    y: event.clientY,
  });

  if (position === null) {
    return undefined;
  }

  // Document positions lie between characters:
  // assoc -1 means the position is after the clicked character (pos - 1).
  // assoc  1 means the position is before the clicked character (pos).
  const offset: number = position.assoc === -1 ? position.pos - 1 : position.pos;

  // Rejects offsets that do not reference an actual document character.
  if (offset < 0 || offset >= view.state.doc.length) {
    return undefined;
  }

  // Gets the on-screen rectangle occupied by the resolved character.
  const characterBounds = view.coordsForChar(offset);

  if (characterBounds === null) {
    return undefined;
  }

  // Prevents clicks in surrounding whitespace from selecting the nearest character.
  if (
    event.clientX < characterBounds.left ||
    event.clientX > characterBounds.right ||
    event.clientY < characterBounds.top ||
    event.clientY > characterBounds.bottom
  ) {
    return undefined;
  }

  return offset;
}
