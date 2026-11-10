import type { Fragment } from "../fragment/Fragment";
import type { RepresentationContent } from "./content/RepresentationContent";
import type { RepresentationId } from "./RepresentationId";

export interface Representation {
  readonly id: RepresentationId;
  readonly sources: readonly string[];
  readonly displayName: string;
  readonly content: RepresentationContent;
  readonly fragments: readonly Fragment[];
}
