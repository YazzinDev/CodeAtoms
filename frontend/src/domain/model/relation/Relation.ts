import type { RelationId } from "./RelationId";
import type { RelationType } from "./RelationType";
import type { FragmentIdSet } from "../fragment/FragmentIdSet";

export interface Relation {
  id: RelationId;
  type: RelationType;
  sources: FragmentIdSet;
  targets: FragmentIdSet;
}
