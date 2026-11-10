import { z } from "zod";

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

/**
 * Recursive TreeNode DTO structure for AST and hierarchical syntax trees.
 */
export type TreeNodeDbDto = {
  readonly fragmentId: string;
  readonly label: string;
  readonly children: readonly TreeNodeDbDto[];
};

export const TreeNodeDbDtoSchema: z.ZodType<TreeNodeDbDto> = z.lazy(() =>
  z.object({
    fragmentId: z.string(),
    label: z.string(),
    children: z.array(TreeNodeDbDtoSchema),
  }),
);

/**
 * Zod schema and DTO contract for tree-based representation content.
 */
export const TreeContentDbDtoSchema = z.object({
  roots: z.array(TreeNodeDbDtoSchema),
});

export type TreeContentDbDto = z.infer<typeof TreeContentDbDtoSchema>;

/**
 * Discriminated / polymorphic content union: Either text content or tree content.
 */
export const RepresentationContentDbDtoSchema = z.union([
  TextContentDbDtoSchema,
  TreeContentDbDtoSchema,
]);

export type RepresentationContentDbDto = z.infer<typeof RepresentationContentDbDtoSchema>;
