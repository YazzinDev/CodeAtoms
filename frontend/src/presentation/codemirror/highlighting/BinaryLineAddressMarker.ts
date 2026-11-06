import { GutterMarker } from "@codemirror/view";

/** Colors an address's line number while preserving CodeMirror's number text. */
export class BinaryLineAddressMarker extends GutterMarker {
  constructor(readonly elementClass: string) {
    super();
  }

  /** Reuses the gutter element when its highlight style stays the same. */
  eq(otherMarker: BinaryLineAddressMarker): boolean {
    return this.elementClass === otherMarker.elementClass;
  }
}
