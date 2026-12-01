import { z } from "zod";
import { OptimizationRule } from "../../../domain/model/compilation/OptimizationStep";

const nonBlankText = z.string().refine((value) => value.trim().length > 0);

/** Validates the optimization history stored in the browser database. */
export const OptimizationStepDbDtoSchema = z.object({
  rule: z.enum(OptimizationRule),
  explanation: nonBlankText,
  sourceFile: nonBlankText,
  beforeRepresentationIds: z.array(nonBlankText).min(1),
  afterRepresentationIds: z.array(nonBlankText).min(1),
  changeRelationId: nonBlankText,
});

export type OptimizationStepDbDto = z.infer<typeof OptimizationStepDbDtoSchema>;
