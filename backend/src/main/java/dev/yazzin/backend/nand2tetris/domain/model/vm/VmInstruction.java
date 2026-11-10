package dev.yazzin.backend.nand2tetris.domain.model.vm;

import lombok.NonNull;

/** Typed VM commands without parser, AST, source or trace metadata. */
public sealed interface VmInstruction {
    record Push(@NonNull VmSegment segment, int index) implements VmInstruction {
        /** Keeps memory operands within the segment's defined index range. */
        public Push {
            checkSegmentIndex(segment, index);
        }
    }

    record Pop(@NonNull VmSegment segment, int index) implements VmInstruction {
        /** Rejects writes to constants and invalid memory operands before rendering. */
        public Pop {
            if (segment == VmSegment.CONSTANT) {
                throw new IllegalArgumentException("Cannot pop to the constant segment");
            }
            checkSegmentIndex(segment, index);
        }
    }

    record Arithmetic(@NonNull VmArithmeticCommand command) implements VmInstruction {}

    record Label(@NonNull String name) implements VmInstruction {
        /** Keeps the label usable as a single VM symbol. */
        public Label {
            checkName(name);
        }
    }

    record Goto(@NonNull String label) implements VmInstruction {
        /** Keeps the jump target usable as a single VM symbol. */
        public Goto {
            checkName(label);
        }
    }

    record IfGoto(@NonNull String label) implements VmInstruction {
        /** Keeps the conditional jump target usable as a single VM symbol. */
        public IfGoto {
            checkName(label);
        }
    }

    record Function(@NonNull String functionName, int localCount) implements VmInstruction {
        /** Prevents malformed function headers and negative local allocation counts. */
        public Function {
            checkName(functionName);
            checkNonNegative(localCount, "localCount");
        }
    }

    record Call(@NonNull String functionName, int argumentCount) implements VmInstruction {
        /** Prevents malformed call targets and negative argument counts. */
        public Call {
            checkName(functionName);
            checkNonNegative(argumentCount, "argumentCount");
        }
    }

    record Return() implements VmInstruction {}

    /** Enforces the fixed sizes of constants, pointer registers and temporary storage. */
    private static void checkSegmentIndex(VmSegment segment, int index) {
        checkNonNegative(index, "index");
        int maximumIndex = switch (segment) {
            case CONSTANT -> 32767;
            case POINTER -> 1;
            case TEMP -> 7;
            default -> Integer.MAX_VALUE;
        };
        if (index > maximumIndex) {
            throw new IllegalArgumentException("Index exceeds the range of segment " + segment);
        }
    }

    /** Enforces the VM symbol syntax shared by labels and function names. */
    private static void checkName(String name) {
        if (!name.matches("[A-Za-z_.:][A-Za-z0-9_.:]*")) {
            throw new IllegalArgumentException("Invalid VM symbol: " + name);
        }
    }

    /** Counts and segment indices cannot describe negative positions or sizes. */
    private static void checkNonNegative(int value, String fieldName) {
        if (value < 0) {
            throw new IllegalArgumentException(fieldName + " must not be negative");
        }
    }
}
