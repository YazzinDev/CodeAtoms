package dev.yazzin.backend.nand2tetris.domain.observation.trace;

import dev.yazzin.backend.nand2tetris.domain.observation.compiler.SourceOccurrence;
import dev.yazzin.backend.shared.domain.model.trace.fragment.Fragment;

/** A JACK fragment with its original document and character range. */
public record JackSourceFragment(Fragment fragment, SourceOccurrence occurrence) {}
