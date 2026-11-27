import { z } from "zod";

/**
 * Zod schema and DTO contract for text offset boundaries.
 */
export const TextRangeApiDtoSchema = z.object({
  startOffset: z.number().int().min(0),
  endOffset: z.number().int().min(0),
});

export type TextRangeApiDto = z.infer<typeof TextRangeApiDtoSchema>;

/**
 * Zod schema and DTO contract for mapping fragments to text slices.
 */
export const FragmentTextMappingApiDtoSchema = z.object({
  fragmentId: z.string(),
  ranges: z.array(TextRangeApiDtoSchema),
});

export type FragmentTextMappingApiDto = z.infer<typeof FragmentTextMappingApiDtoSchema>;

export const FragmentLineNumberMappingApiDtoSchema = z.object({
  fragmentId: z.string(),
  lineNumber: z.number().int().positive(),
});

/**
 * Zod schema and DTO contract for text-based representation content.
 */
export const TextContentApiDtoSchema = z.object({
  text: z.string(),
  syntax: z.string().optional(),
  fragmentTextMappings: z.array(FragmentTextMappingApiDtoSchema),
  lineNumberMappings: z.array(FragmentLineNumberMappingApiDtoSchema),
});

export type TextContentApiDto = z.infer<typeof TextContentApiDtoSchema>;

/**
 * Recursive TreeNode DTO structure for AST and hierarchical syntax trees.
 */
export type TreeNodeApiDto = {
  readonly fragmentId: string;
  readonly label: string;
  readonly children: readonly TreeNodeApiDto[];
};

export const TreeNodeApiDtoSchema: z.ZodType<TreeNodeApiDto> = z.lazy(() =>
  z.object({
    fragmentId: z.string(),
    label: z.string(),
    children: z.array(TreeNodeApiDtoSchema),
  }),
);

/**
 * Zod schema and DTO contract for tree-based representation content.
 */
export const TreeContentApiDtoSchema = z.object({
  roots: z.array(TreeNodeApiDtoSchema),
});

export type TreeContentApiDto = z.infer<typeof TreeContentApiDtoSchema>;

/**
 * Discriminated / polymorphic content union: Either text content or tree content.
 */
export const RepresentationContentApiDtoSchema = z.union([
  TextContentApiDtoSchema,
  TreeContentApiDtoSchema,
]);

export type RepresentationContentApiDto = z.infer<typeof RepresentationContentApiDtoSchema>;
