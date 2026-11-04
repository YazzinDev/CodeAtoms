const BUILTIN_ADDRESSES = new Set(["SP", "LCL", "ARG", "THIS", "THAT", "SCREEN", "KBD"]);

/** Keeps names as Symbol while the base parser collects label declarations. */
export function retainHackSymbol(): number {
  return -1;
}

/** Recognizes predefined Hack addresses independently of parser categories. */
export function isBuiltinHackAddress(symbolName: string): boolean {
  // Match only the predefined registers R0–R15: one digit 0–9 or 1 followed by 0–5.
  // The anchors require the whole name to match, excluding names such as R1value.
  return BUILTIN_ADDRESSES.has(symbolName) || /^R(?:[0-9]|1[0-5])$/.test(symbolName);
}
