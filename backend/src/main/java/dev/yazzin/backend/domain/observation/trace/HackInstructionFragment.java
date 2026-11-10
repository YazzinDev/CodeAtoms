package dev.yazzin.backend.domain.observation.trace;

import dev.yazzin.backend.domain.model.nand2tetris.hack.HackInstruction;
import dev.yazzin.backend.domain.model.shared.source.SourceSpan;
import dev.yazzin.backend.domain.model.shared.trace.fragment.Fragment;

/** A Hack instruction with its exact object and rendered text range. */
public record HackInstructionFragment(Fragment fragment, HackInstruction instruction, SourceSpan textSpan) {}
