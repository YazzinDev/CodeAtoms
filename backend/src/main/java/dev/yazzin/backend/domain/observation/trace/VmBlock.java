package dev.yazzin.backend.domain.observation.trace;

import dev.yazzin.backend.domain.model.trace.fragment.Fragment;
import dev.yazzin.backend.domain.observation.compiler.VmInstructionRange;

/** A VM block fragment with the range of instructions it contains. */
public record VmBlock(Fragment fragment, VmInstructionRange instructions) {}
