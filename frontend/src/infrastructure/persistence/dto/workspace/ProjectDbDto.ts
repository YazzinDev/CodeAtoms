import { z } from "zod";
import { OptimizationRule } from "../../../../domain/model/compilation/OptimizationStep";
import { TargetCompiler } from "../../../../application/model/TargetCompiler";

/** Stores source files and compiler settings independently of the compiled trace. */
export const ProjectDbDtoSchema = z.object({
  sources: z.array(z.object({ sourceFileName: z.string(), sourceCode: z.string() })),
  selectedCompiler: z.enum(TargetCompiler).default(TargetCompiler.JACK),
  selectedOptimizationRules: z.array(z.enum(OptimizationRule)),
  exampleId: z.string().optional(),
});

export type ProjectDbDto = z.infer<typeof ProjectDbDtoSchema>;
