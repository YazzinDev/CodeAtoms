import type { FragmentTextMapping } from "./FragmentTextMapping";
import type { FragmentLineNumberMapping } from "./FragmentLineNumberMapping";

export interface TextContent {
  readonly text: string;
  readonly syntax?: string;
  readonly fragmentTextMappings: readonly FragmentTextMapping[];
  readonly lineNumberMappings: readonly FragmentLineNumberMapping[];
}
