/** Identifies the representations produced by the JACK compilation pipeline. */
export const JackStage = {
  JACK: "JACK",
  AST: "AST",
  OPTIMIZED_AST: "OPTIMIZED_AST",
  OPTIMIZED_JACK: "OPTIMIZED_JACK",
  VM: "VM",
  HACK: "HACK",
  BINARY: "BINARY",
} as const;
