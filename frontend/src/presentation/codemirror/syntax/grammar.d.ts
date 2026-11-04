// The lezer() plugin in frontend/vite.config.ts generates parser modules from .grammar imports.
// Generated code is served by Vite during development and included in the production bundle.
declare module "*.grammar" {
  export const parser: import("@lezer/lr").LRParser;
}

// Lezer generates these numeric syntax categories from hack.grammar.
// hackSyntaxExtension.ts uses them to distinguish predefined symbols and declared labels from variables.
declare module "*.grammar.terms" {
  // Predefined symbols such as SP and R0, recognized by hackSymbols.ts.
  export const BuiltinAddress: number;
  // A name such as @LOOP is a label reference only when (LOOP) is declared in the document.
  // Other non-predefined names remain Symbol and receive the variable color.
  export const LabelReference: number;
}
