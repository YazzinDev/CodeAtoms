package dev.yazzin.backend.domain.observation.trace;

import dev.yazzin.backend.domain.model.compiler.binary.BinaryInstruction;
import dev.yazzin.backend.domain.model.compiler.source.SourceSpan;
import dev.yazzin.backend.domain.model.trace.fragment.Fragment;

/** A binary fragment with its emitted machine word and exact text range. */
public record BinaryInstructionFragment(Fragment fragment, BinaryInstruction instruction, SourceSpan textSpan) {}
