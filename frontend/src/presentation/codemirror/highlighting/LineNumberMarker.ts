import { GutterMarker } from "@codemirror/view";

/** Colors a line number while preserving CodeMirror's number text. */
export class LineNumberMarker extends GutterMarker {
  constructor(readonly elementClass: string) {
    super();
  }

  /** Reuses the gutter element when its highlight style stays the same. */
  eq(otherMarker: LineNumberMarker): boolean {
    return this.elementClass === otherMarker.elementClass;
  }
}
