import { z } from "zod";
import { OptimizationRule } from "../../../domain/model/compilation/OptimizationStep";

const nonBlankText = z.string().refine((value) => value.trim().length > 0);

/** Validates the optimization history returned by the backend. */
export const OptimizationStepApiDtoSchema = z.object({
  rule: z.enum(OptimizationRule),
  explanation: nonBlankText,
  sourceFile: nonBlankText,
  beforeAst: nonBlankText,
  beforeJack: nonBlankText,
  afterAst: nonBlankText,
  afterJack: nonBlankText,
  relationId: nonBlankText,
});

export type OptimizationStepApiDto = z.infer<typeof OptimizationStepApiDtoSchema>;
