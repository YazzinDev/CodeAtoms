package dev.yazzin.backend.nand2tetris.domain.compiler.binary;

import dev.yazzin.backend.nand2tetris.domain.model.binary.BinaryEncodingResult;
import dev.yazzin.backend.nand2tetris.domain.model.binary.BinaryInstruction;
import dev.yazzin.backend.nand2tetris.domain.model.hack.HackInstruction;
import dev.yazzin.backend.nand2tetris.domain.model.hack.RenderedHackProgram;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** Resolves labels before encoding A and C instructions in their original order. */
public final class BinaryCompiler {

    /** Returns machine words with their assembly origins or reports the Hack ROM limit. */
    public BinaryEncodingResult compile(RenderedHackProgram program, CompilationObserver observer) {
        List<HackInstruction> instructions = program.instructions();
        HackAssemblySymbols hackAssemblySymbols = new HackAssemblySymbols(instructions);
        if (hackAssemblySymbols.romLimitExceeded()) {
            BinaryEncodingResult romLimitResult = new BinaryEncodingResult.RomLimitExceeded();
            return romLimitResult;
        }
        List<BinaryInstruction> words = new ArrayList<>();
        List<HackInstruction.Label> labelsAwaitingInstruction = new ArrayList<>();
        for (HackInstruction instruction : instructions) {
            // Labels name the next ROM address. They do not produce a machine word.
            if (instruction instanceof HackInstruction.Label label) {
                labelsAwaitingInstruction.add(label);
                continue;
            }

            // Emit the word before reporting labels that name this instruction's address.
            int value = encode(instruction, hackAssemblySymbols);
            BinaryInstruction word = new BinaryInstruction(value);
            words.add(word);
            observer.binaryInstructionEmitted(instruction, word);
            for (HackInstruction.Label label : labelsAwaitingInstruction) {
                observer.binaryLabelTargetResolved(label, word);
            }
            labelsAwaitingInstruction.clear();
        }
        Map<String, Integer> variableAddresses = hackAssemblySymbols.variableAddresses();
        Map<String, Integer> labelAddresses = hackAssemblySymbols.labelAddresses();
        BinaryEncodingResult.Success encodingResult =
                new BinaryEncodingResult.Success(words, variableAddresses, labelAddresses);
        return encodingResult;
    }

    /** Combines the fixed instruction prefix with the resolved address or C instruction fields. */
    private int encode(HackInstruction instruction, HackAssemblySymbols hackAssemblySymbols) {
        return switch (instruction) {
            case HackInstruction.Address address -> hackAssemblySymbols.resolve(address.value());
            case HackInstruction.Compute compute ->
                0b1110000000000000
                        | (computationBits(compute.computation()) << 6)
                        | (destinationBits(compute.destination()) << 3)
                        | jumpBits(compute.jump());
            case HackInstruction.Label ignored ->
                throw new IllegalArgumentException("Labels have no binary instruction");
        };
    }

    /** Encodes the ALU control bits, including the A or M input selection. */
    private int computationBits(String computation) {
        return switch (computation) {
            case "0" -> 0b0101010;
            case "1" -> 0b0111111;
            case "-1" -> 0b0111010;
            case "D" -> 0b0001100;
            case "A" -> 0b0110000;
            case "M" -> 0b1110000;
            case "!D" -> 0b0001101;
            case "!A" -> 0b0110001;
            case "!M" -> 0b1110001;
            case "-D" -> 0b0001111;
            case "-A" -> 0b0110011;
            case "-M" -> 0b1110011;
            case "D+1" -> 0b0011111;
            case "A+1" -> 0b0110111;
            case "M+1" -> 0b1110111;
            case "D-1" -> 0b0001110;
            case "A-1" -> 0b0110010;
            case "M-1" -> 0b1110010;
            case "D+A" -> 0b0000010;
            case "D+M" -> 0b1000010;
            case "D-A" -> 0b0010011;
            case "D-M" -> 0b1010011;
            case "A-D" -> 0b0000111;
            case "M-D" -> 0b1000111;
            case "D&A" -> 0b0000000;
            case "D&M" -> 0b1000000;
            case "D|A" -> 0b0010101;
            case "D|M" -> 0b1010101;
            default -> throw new IllegalArgumentException("Unknown computation: " + computation);
        };
    }

    /** Selects the registers written by the ALU result. */
    private int destinationBits(String destination) {
        int bits = 0;
        if (destination.contains("A")) {
            bits |= 0b100;
        }
        if (destination.contains("D")) {
            bits |= 0b010;
        }
        if (destination.contains("M")) {
            bits |= 0b001;
        }
        return bits;
    }

    /** Encodes the signed ALU result condition used for a jump. */
    private int jumpBits(String jump) {
        return switch (jump) {
            case "" -> 0b000;
            case "JGT" -> 0b001;
            case "JEQ" -> 0b010;
            case "JGE" -> 0b011;
            case "JLT" -> 0b100;
            case "JNE" -> 0b101;
            case "JLE" -> 0b110;
            case "JMP" -> 0b111;
            default -> throw new IllegalArgumentException("Unknown jump: " + jump);
        };
    }
}
