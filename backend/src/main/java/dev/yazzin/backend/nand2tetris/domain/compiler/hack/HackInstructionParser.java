package dev.yazzin.backend.nand2tetris.domain.compiler.hack;

import dev.yazzin.backend.nand2tetris.domain.model.hack.HackInstruction;

/** Reads expanded mapping lines into the typed assembly model. */
final class HackInstructionParser {
    /** Accepts one instruction after comments and whitespace have been removed. */
    HackInstruction parse(String line) {
        if (line.startsWith("@")) {
            return new HackInstruction.Address(line.substring(1));
        }
        if (line.startsWith("(") && line.endsWith(")")) {
            return new HackInstruction.Label(line.substring(1, line.length() - 1));
        }
        int equals = line.indexOf('=');
        int semicolon = line.indexOf(';');
        if (equals == 0 || semicolon == line.length() - 1 || (semicolon >= 0 && equals > semicolon)) {
            throw new IllegalArgumentException("Invalid Hack instruction: " + line);
        }
        String destination = equals < 0 ? "" : line.substring(0, equals);
        String computation = line.substring(equals + 1, semicolon < 0 ? line.length() : semicolon);
        String jump = semicolon < 0 ? "" : line.substring(semicolon + 1);
        return new HackInstruction.Compute(destination, computation, jump);
    }
}
