import { z } from "zod";
import { OptimizationRule } from "../../../../domain/model/compilation/OptimizationStep";

/** Stores source files and checkbox selections independently of the compiled trace. */
export const ProjectDbDtoSchema = z.object({
  sources: z.array(z.object({ sourceFileName: z.string(), sourceCode: z.string() })),
  selectedOptimizationRules: z.array(z.enum(OptimizationRule)),
});

export type ProjectDbDto = z.infer<typeof ProjectDbDtoSchema>;
