package dev.yazzin.backend.domain.observation.trace;

import dev.yazzin.backend.domain.model.compiler.hack.HackBlock;
import dev.yazzin.backend.domain.model.trace.fragment.Fragment;

/** A Hack block created by one VM mapping or by the bootstrap. */
public record HackBlockFragment(Fragment fragment, HackBlock block) {}
