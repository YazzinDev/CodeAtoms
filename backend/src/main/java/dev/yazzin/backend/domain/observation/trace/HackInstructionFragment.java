package dev.yazzin.backend.domain.observation.trace;

import dev.yazzin.backend.domain.model.compiler.hack.HackInstruction;
import dev.yazzin.backend.domain.model.compiler.source.SourceSpan;
import dev.yazzin.backend.domain.model.trace.fragment.Fragment;

/** A Hack instruction with its exact object and rendered text range. */
public record HackInstructionFragment(Fragment fragment, HackInstruction instruction, SourceSpan textSpan) {}
