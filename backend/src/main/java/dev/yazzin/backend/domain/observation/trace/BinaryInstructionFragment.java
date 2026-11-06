package dev.yazzin.backend.domain.observation.trace;

import dev.yazzin.backend.domain.model.compiler.binary.BinaryInstruction;
import dev.yazzin.backend.domain.model.compiler.source.SourceSpan;
import dev.yazzin.backend.domain.model.trace.fragment.Fragment;

/** A binary fragment with its machine word and text range. Line addresses use the range of their instruction. */
public record BinaryInstructionFragment(Fragment fragment, BinaryInstruction instruction, SourceSpan textSpan) {}
