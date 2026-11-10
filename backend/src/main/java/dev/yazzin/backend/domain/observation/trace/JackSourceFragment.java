package dev.yazzin.backend.domain.observation.trace;

import dev.yazzin.backend.domain.model.shared.trace.fragment.Fragment;
import dev.yazzin.backend.domain.observation.compiler.SourceOccurrence;

/** A JACK fragment with its original document and character range. */
public record JackSourceFragment(Fragment fragment, SourceOccurrence occurrence) {}
