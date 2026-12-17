import { VM_HACK_PATTERNS } from "../../application/model/VmHackMapping";

export const mappingGroups = [
  { label: "Arithmetic", commands: ["add", "sub", "neg"] },
  { label: "Logic", commands: ["and", "or", "not", "eq", "lt", "gt"] },
  { label: "Memory Access", commands: ["push", "pop"] },
  { label: "Control Flow", commands: ["label", "goto", "if-goto"] },
  { label: "Function Calls", commands: ["function", "call", "return"] },
].map(({ label, commands }) => ({
  label,
  vmPatterns: VM_HACK_PATTERNS.filter((vmPattern) => commands.includes(vmPattern.split(" ", 1)[0])),
}));

export const mappingOptions = mappingGroups.flatMap(({ vmPatterns }) => vmPatterns);
