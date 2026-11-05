import { expect } from "vitest";

const WORD_MASK = 0xffff;
const ADDRESS_MASK = 0x7fff;
const ALU_MEMORY = 0x1000;
const ZERO_X = 0x0800;
const NEGATE_X = 0x0400;
const ZERO_Y = 0x0200;
const NEGATE_Y = 0x0100;
const ADD_INPUTS = 0x0080;
const NEGATE_OUTPUT = 0x0040;
const STORE_A = 0x0020;
const STORE_D = 0x0010;
const STORE_M = 0x0008;

/** Executes the demos' straight-line binary programs using Hack's ALU control bits. */
export function executeStraightLineHack(words: readonly string[], ram: Uint16Array): void {
  let addressRegister = 0;
  let dataRegister = 0;
  for (const word of words) {
    const instruction = Number.parseInt(word, 2);
    // A-instructions load a literal address without passing through the ALU.
    if ((instruction & 0x8000) === 0) {
      addressRegister = instruction;
      continue;
    }
    // Simultaneous destinations use the address held before this instruction.
    const memoryAddress = addressRegister & ADDRESS_MASK;
    let inputX = instruction & ZERO_X ? 0 : dataRegister;
    let inputY = instruction & ALU_MEMORY ? ram[memoryAddress] : addressRegister;
    if (instruction & NEGATE_X) {
      inputX = ~inputX;
    }
    if (instruction & ZERO_Y) {
      inputY = 0;
    }
    if (instruction & NEGATE_Y) {
      inputY = ~inputY;
    }
    let output = instruction & ADD_INPUTS ? inputX + inputY : inputX & inputY;
    if (instruction & NEGATE_OUTPUT) {
      output = ~output;
    }
    output &= WORD_MASK;
    if (instruction & STORE_M) {
      ram[memoryAddress] = output;
    }
    if (instruction & STORE_D) {
      dataRegister = output;
    }
    if (instruction & STORE_A) {
      addressRegister = output;
    }
  }
}

/** Compares demo encodings with the independent Hack instruction table. */
export function expectMatchingHackEncoding(
  assembly: readonly string[],
  words: readonly string[],
): void {
  const symbols: Record<string, number> = { SP: 0, LCL: 1, THAT: 4, R13: 13 };
  const compBits: Record<string, string> = {
    A: "0110000",
    M: "1110000",
    D: "0001100",
    "D+M": "1000010",
    "M+1": "1110111",
    "M-1": "1110010",
    "A-1": "0110010",
  };
  expect(words).toHaveLength(assembly.length);
  for (const [instructionIndex, line] of assembly.entries()) {
    const word = words[instructionIndex];
    expect(word, line).toMatch(/^[01]{16}$/);
    if (line.startsWith("@")) {
      const address = symbols[line.slice(1)] ?? Number(line.slice(1));
      expect(word, line).toBe(address.toString(2).padStart(16, "0"));
      continue;
    }
    const [destination, computation] = line.split("=");
    const destinations = ["A", "D", "M"]
      .map((register) => (destination.includes(register) ? "1" : "0"))
      .join("");
    expect(compBits[computation], line).toBeDefined();
    expect(word, line).toBe(`111${compBits[computation]}${destinations}000`);
  }
}
