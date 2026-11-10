package dev.yazzin.backend.domain.observation.trace;

import dev.yazzin.backend.domain.model.nand2tetris.binary.BinaryInstruction;
import dev.yazzin.backend.domain.model.shared.source.SourceSpan;
import dev.yazzin.backend.domain.model.shared.trace.fragment.Fragment;

/** A binary fragment with its machine word and text range. Line addresses use the range of their instruction. */
public record BinaryInstructionFragment(Fragment fragment, BinaryInstruction instruction, SourceSpan textSpan) {}
