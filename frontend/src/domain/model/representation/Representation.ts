import type { Fragment } from "../fragment/Fragment";
import type { RepresentationContent } from "./content/RepresentationContent";
import type { RepresentationId } from "./RepresentationId";
import type { Stage } from "./Stage";

export interface Representation {
  readonly id: RepresentationId;
  readonly sourceFile?: string;
  readonly stage: Stage;
  readonly displayName?: string;
  readonly sequenceNumber: number;
  readonly content: RepresentationContent;
  readonly fragments: readonly Fragment[];
}
