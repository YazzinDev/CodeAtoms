package dev.yazzin.backend.nand2tetris.domain.observation.trace;

import dev.yazzin.backend.nand2tetris.domain.model.hack.HackInstruction;
import dev.yazzin.backend.shared.domain.model.source.SourceSpan;
import dev.yazzin.backend.shared.domain.model.trace.fragment.Fragment;

/** A Hack instruction with its exact object and rendered text range. */
public record HackInstructionFragment(Fragment fragment, HackInstruction instruction, SourceSpan textSpan) {}
