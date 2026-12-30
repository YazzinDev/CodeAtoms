package dev.yazzin.backend.nand2tetris.domain.model.hack;

import java.util.Set;
import lombok.NonNull;

/** Typed assembly instructions. Labels do not occupy a machine instruction address. */
public sealed interface HackInstruction {
    record Address(@NonNull String value) implements HackInstruction {
        /** Keeps A operands within the Hack address range or valid symbol syntax. */
        public Address {
            if (value.matches("[0-9]+")) {
                if (Long.parseLong(value) > 32767) {
                    throw new IllegalArgumentException("Hack address exceeds 32767: " + value);
                }
            } else {
                checkSymbol(value);
            }
        }
    }

    record Compute(
            @NonNull String destination,
            @NonNull String computation,
            @NonNull String jump) implements HackInstruction {
        /** Rejects invalid assembly before it can enter a successful compilation result. */
        public Compute {
            if (!Set.of("", "M", "D", "MD", "A", "AM", "AD", "AMD").contains(destination)
                    || !Set.of(
                                    "0", "1", "-1", "D", "A", "M", "!D", "!A", "!M", "-D", "-A", "-M", "D+1", "A+1",
                                    "M+1", "D-1", "A-1", "M-1", "D+A", "D+M", "D-A", "D-M", "A-D", "M-D", "D&A", "D&M",
                                    "D|A", "D|M")
                            .contains(computation)
                    || !Set.of("", "JGT", "JEQ", "JGE", "JLT", "JNE", "JLE", "JMP")
                            .contains(jump)) {
                throw new IllegalArgumentException(
                        "Invalid Hack computation: " + destination + "=" + computation + ";" + jump);
            }
        }
    }

    record Label(@NonNull String name) implements HackInstruction {
        /** Keeps label declarations compatible with A-instruction references. */
        public Label {
            checkSymbol(name);
        }
    }

    /** Shares the Hack symbol syntax between declarations and references. */
    private static void checkSymbol(String name) {
        if (!name.matches("[A-Za-z_.$:][A-Za-z0-9_.$:]*")) {
            throw new IllegalArgumentException("Invalid Hack symbol: " + name);
        }
    }
}
