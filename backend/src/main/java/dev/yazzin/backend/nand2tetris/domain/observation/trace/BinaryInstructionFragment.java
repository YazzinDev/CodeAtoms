package dev.yazzin.backend.nand2tetris.domain.observation.trace;

import dev.yazzin.backend.nand2tetris.domain.model.binary.BinaryInstruction;
import dev.yazzin.backend.shared.domain.model.source.SourceSpan;
import dev.yazzin.backend.shared.domain.model.trace.fragment.Fragment;

/** A binary fragment with its machine word and text range. Line addresses use the range of their instruction. */
public record BinaryInstructionFragment(Fragment fragment, BinaryInstruction instruction, SourceSpan textSpan) {}
