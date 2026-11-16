export interface VmHackMapping {
  readonly vm: string;
  readonly hack: readonly string[];
}

/** The supported VM variants contain no Hack instruction templates. */
export const VM_HACK_PATTERNS: readonly string[] = [
  // Memory access variants include the fixed pointer indices.
  "push constant {value}",
  "push local {index}",
  "push argument {index}",
  "push this {index}",
  "push that {index}",
  "push temp {index}",
  "push pointer 0",
  "push pointer 1",
  "push static {index}",
  "pop local {index}",
  "pop argument {index}",
  "pop this {index}",
  "pop that {index}",
  "pop temp {index}",
  "pop pointer 0",
  "pop pointer 1",
  "pop static {index}",
  // Arithmetic and comparison commands have no operands.
  "add",
  "sub",
  "and",
  "or",
  "neg",
  "not",
  "eq",
  "lt",
  "gt",
  // Branch and function patterns declare the labels, names and counts they need.
  "label {label}",
  "goto {label}",
  "if-goto {label}",
  "function {name} {count}",
  "call {name} {count}",
  "return",
];
