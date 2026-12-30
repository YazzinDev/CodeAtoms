import { z } from "zod";
import { treeNodeSchema } from "../../serialization/TreeNodeMapping";

/**
 * Zod schema and DTO contract for text offset boundaries.
 */
export const TextRangeDbDtoSchema = z.object({
  startOffset: z.number().int().min(0),
  endOffset: z.number().int().min(0),
});

export type TextRangeDbDto = z.infer<typeof TextRangeDbDtoSchema>;

/**
 * Zod schema and DTO contract for mapping fragments to text slices.
 */
export const FragmentTextMappingDbDtoSchema = z.object({
  fragmentId: z.string(),
  ranges: z.array(TextRangeDbDtoSchema),
});

export type FragmentTextMappingDbDto = z.infer<typeof FragmentTextMappingDbDtoSchema>;

export const FragmentLineNumberMappingDbDtoSchema = z.object({
  fragmentId: z.string(),
  lineNumber: z.number().int().positive(),
});

/**
 * Zod schema and DTO contract for text-based representation content.
 */
export const TextContentDbDtoSchema = z.object({
  text: z.string(),
  syntax: z.string().optional(),
  fragmentTextMappings: z.array(FragmentTextMappingDbDtoSchema),
  lineNumberMappings: z.array(FragmentLineNumberMappingDbDtoSchema),
});

export type TextContentDbDto = z.infer<typeof TextContentDbDtoSchema>;

/** IndexedDB clones each record, so the nesting of the record must be independent of AST depth. */
const storedTreeNodes = z
  .array(z.object({ fragmentId: z.string(), label: z.string(), depth: z.int().nonnegative() }))
  .min(1)
  .refine(
    (nodes) =>
      nodes.every(({ depth }, index) =>
        index === 0 ? depth === 0 : depth > 0 && depth <= nodes[index - 1].depth + 1,
      ),
    "A tree must have one root and a parent for each descendant.",
  );

/** Reads both pre-order rows and nested root records from saved workspaces. */
export const TreeContentDbDtoSchema = z.union([
  z.object({ nodes: storedTreeNodes }),
  z.object({ root: treeNodeSchema }),
]);

export type TreeContentDbDto = z.infer<typeof TreeContentDbDtoSchema>;

/**
 * Discriminated / polymorphic content union: Either text content or tree content.
 */
export const RepresentationContentDbDtoSchema = z.union([
  TextContentDbDtoSchema,
  TreeContentDbDtoSchema,
]);

export type RepresentationContentDbDto = z.infer<typeof RepresentationContentDbDtoSchema>;
