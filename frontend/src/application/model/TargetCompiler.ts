import { OptimizationRule } from "../../domain/model/compilation/OptimizationStep";

export enum TargetCompiler {
  JACK = "jack",
  PASCAL = "pascal",
}

export interface TargetCompilerDefinition {
  readonly displayName: string;
  readonly sourceDescription: string;
  readonly sourceExtension: string;
  readonly allowsMultipleSources: boolean;
  readonly supportedOptimizations: readonly OptimizationRule[];
  readonly showJackMappings: boolean;
}

export const TARGET_COMPILERS: Readonly<Record<TargetCompiler, TargetCompilerDefinition>> = {
  [TargetCompiler.JACK]: {
    displayName: "Jack",
    sourceDescription: "JACK files",
    sourceExtension: ".jack",
    allowsMultipleSources: true,
    supportedOptimizations: [
      OptimizationRule.CONSTANT_FOLDING,
      OptimizationRule.CONSTANT_PROPAGATION,
      OptimizationRule.UNREACHABLE_CODE_ELIMINATION,
      OptimizationRule.DEAD_ASSIGNMENT_ELIMINATION,
      OptimizationRule.UNUSED_VARIABLE_ELIMINATION,
    ],
    showJackMappings: true,
  },
  [TargetCompiler.PASCAL]: {
    displayName: "Pascal",
    sourceDescription: "Pascal file",
    sourceExtension: ".pas",
    allowsMultipleSources: false,
    supportedOptimizations: [],
    showJackMappings: false,
  },
};
