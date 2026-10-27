import type { Relation } from "../relation/Relation";
import type { Representation } from "../representation/Representation";

export interface CompilationTrace {
  readonly representations: readonly Representation[];
  readonly relations: readonly Relation[];
}
