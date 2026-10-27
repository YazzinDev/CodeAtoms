import { z } from "zod";

/**
 * Zod schema and DTO contract for text offset boundaries.
 */
export const TextRangeDtoSchema = z.object({
  startOffset: z.number().int().min(0),
  endOffset: z.number().int().min(0),
});

export type TextRangeDto = z.infer<typeof TextRangeDtoSchema>;

/**
 * Zod schema and DTO contract for mapping fragments to text slices.
 */
export const FragmentTextMappingDtoSchema = z.object({
  fragmentId: z.string(),
  ranges: z.array(TextRangeDtoSchema),
});

export type FragmentTextMappingDto = z.infer<typeof FragmentTextMappingDtoSchema>;

/**
 * Zod schema and DTO contract for text-based representation content.
 */
export const TextContentDtoSchema = z.object({
  text: z.string(),
  fragmentMappings: z.array(FragmentTextMappingDtoSchema),
});

export type TextContentDto = z.infer<typeof TextContentDtoSchema>;

/**
 * Recursive TreeNode DTO structure for AST and hierarchical syntax trees.
 */
export type TreeNodeDto = {
  readonly fragmentId: string;
  readonly label: string;
  readonly children: readonly TreeNodeDto[];
};

export const TreeNodeDtoSchema: z.ZodType<TreeNodeDto> = z.lazy(() =>
  z.object({
    fragmentId: z.string(),
    label: z.string(),
    children: z.array(TreeNodeDtoSchema),
  }),
);

/**
 * Zod schema and DTO contract for tree-based representation content.
 */
export const TreeContentDtoSchema = z.object({
  roots: z.array(TreeNodeDtoSchema),
});

export type TreeContentDto = z.infer<typeof TreeContentDtoSchema>;

/**
 * Discriminated / polymorphic content union: Either text content or tree content.
 */
export const RepresentationContentDtoSchema = z.union([TextContentDtoSchema, TreeContentDtoSchema]);

export type RepresentationContentDto = z.infer<typeof RepresentationContentDtoSchema>;
