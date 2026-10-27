import type { FragmentTextMapping } from "./FragmentTextMapping";

export interface TextContent {
  readonly text: string;
  readonly fragmentMappings: readonly FragmentTextMapping[];
}
