package dev.yazzin.backend.nand2tetris.domain.observation.trace;

import static dev.yazzin.backend.assertions.CompilationObservationsAssert.assertThatObservations;

import dev.yazzin.backend.nand2tetris.domain.model.binary.BinaryInstruction;
import dev.yazzin.backend.nand2tetris.domain.model.fragment.BinaryFragmentType;
import dev.yazzin.backend.nand2tetris.domain.model.fragment.HackFragmentType;
import dev.yazzin.backend.nand2tetris.domain.model.hack.HackInstruction;
import dev.yazzin.backend.shared.domain.model.source.SourceSpan;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("Hack and binary field observations")
class HackBinaryFieldObservationTest {
    @Test
    @DisplayName("Equal compute instructions map each field to their own binary word")
    void mapsFieldsOfEqualComputeInstructionsToTheirOwnBinaryWords() {
        // Arrange
        HackInstruction firstHackInstruction = new HackInstruction.Compute("D", "D", "JGT");
        HackInstruction secondHackInstruction = new HackInstruction.Compute("D", "D", "JGT");
        BinaryInstruction firstBinaryInstruction = new BinaryInstruction(0b1110001100010001);
        BinaryInstruction secondBinaryInstruction = new BinaryInstruction(0b1110001100010001);

        // Act
        CompilationObservations compilationObservations = observeInstructions(
                List.of(firstHackInstruction, secondHackInstruction),
                List.of(firstBinaryInstruction, secondBinaryInstruction));

        // Assert
        assertThatObservations(compilationObservations)
                .hasOnlyFieldMapping(
                        firstHackInstruction,
                        HackFragmentType.HACK_DEST,
                        firstBinaryInstruction,
                        BinaryFragmentType.BINARY_DEST)
                .hasOnlyFieldMapping(
                        secondHackInstruction,
                        HackFragmentType.HACK_DEST,
                        secondBinaryInstruction,
                        BinaryFragmentType.BINARY_DEST)
                .hasOnlyFieldMapping(
                        firstHackInstruction,
                        HackFragmentType.HACK_COMP,
                        firstBinaryInstruction,
                        BinaryFragmentType.BINARY_COMP)
                .hasOnlyFieldMapping(
                        secondHackInstruction,
                        HackFragmentType.HACK_COMP,
                        secondBinaryInstruction,
                        BinaryFragmentType.BINARY_COMP)
                .hasOnlyFieldMapping(
                        firstHackInstruction,
                        HackFragmentType.HACK_JUMP,
                        firstBinaryInstruction,
                        BinaryFragmentType.BINARY_JUMP)
                .hasOnlyFieldMapping(
                        secondHackInstruction,
                        HackFragmentType.HACK_JUMP,
                        secondBinaryInstruction,
                        BinaryFragmentType.BINARY_JUMP);
    }

    @Test
    @DisplayName("Equal address instructions map each address to their own binary word")
    void mapsAddressesOfEqualInstructionsToTheirOwnBinaryWords() {
        // Arrange
        HackInstruction firstHackInstruction = new HackInstruction.Address("7");
        HackInstruction secondHackInstruction = new HackInstruction.Address("7");
        BinaryInstruction firstBinaryInstruction = new BinaryInstruction(7);
        BinaryInstruction secondBinaryInstruction = new BinaryInstruction(7);

        // Act
        CompilationObservations compilationObservations = observeInstructions(
                List.of(firstHackInstruction, secondHackInstruction),
                List.of(firstBinaryInstruction, secondBinaryInstruction));

        // Assert
        assertThatObservations(compilationObservations)
                .hasOnlyFieldMapping(
                        firstHackInstruction,
                        HackFragmentType.HACK_ADDRESS_VALUE,
                        firstBinaryInstruction,
                        BinaryFragmentType.BINARY_ADDRESS_VALUE)
                .hasOnlyFieldMapping(
                        secondHackInstruction,
                        HackFragmentType.HACK_ADDRESS_VALUE,
                        secondBinaryInstruction,
                        BinaryFragmentType.BINARY_ADDRESS_VALUE);
    }

    @Test
    @DisplayName("A binary destination has no Hack field mapping when the destination is absent")
    void leavesBinaryDestinationUnlinkedWhenHackDestinationIsAbsent() {
        // Arrange
        HackInstruction hackInstruction = new HackInstruction.Compute("", "D", "JGT");
        BinaryInstruction binaryInstruction = new BinaryInstruction(0b1110001100000001);

        // Act
        CompilationObservations compilationObservations =
                observeInstructions(List.of(hackInstruction), List.of(binaryInstruction));

        // Assert
        assertThatObservations(compilationObservations)
                .hasNoFieldMappingTo(binaryInstruction, BinaryFragmentType.BINARY_DEST);
    }

    @Test
    @DisplayName("A binary jump has no Hack field mapping when the jump is absent")
    void leavesBinaryJumpUnlinkedWhenHackJumpIsAbsent() {
        // Arrange
        HackInstruction hackInstruction = new HackInstruction.Compute("D", "D", "");
        BinaryInstruction binaryInstruction = new BinaryInstruction(0b1110001100010000);

        // Act
        CompilationObservations compilationObservations =
                observeInstructions(List.of(hackInstruction), List.of(binaryInstruction));

        // Assert
        assertThatObservations(compilationObservations)
                .hasNoFieldMappingTo(binaryInstruction, BinaryFragmentType.BINARY_JUMP);
    }

    /** Collects the supplied instructions in order so equal values keep their own observed objects. */
    private CompilationObservations observeInstructions(
            List<HackInstruction> hackInstructions, List<BinaryInstruction> binaryInstructions) {
        CompilationTraceObserver compilationTraceObserver = new CompilationTraceObserver();
        compilationTraceObserver.hackStackInitializationEmitted(hackInstructions);
        for (int instructionIndex = 0; instructionIndex < hackInstructions.size(); instructionIndex++) {
            HackInstruction hackInstruction = hackInstructions.get(instructionIndex);
            BinaryInstruction binaryInstruction = binaryInstructions.get(instructionIndex);
            compilationTraceObserver.hackInstructionRendered(hackInstruction, new SourceSpan(0, 8));
            compilationTraceObserver.binaryInstructionEmitted(hackInstruction, binaryInstruction);
            compilationTraceObserver.binaryInstructionRendered(binaryInstruction, new SourceSpan(0, 15));
        }
        return compilationTraceObserver.assembleCompilationObservations();
    }
}
