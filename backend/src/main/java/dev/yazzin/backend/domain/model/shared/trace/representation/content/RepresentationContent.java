package dev.yazzin.backend.domain.model.shared.trace.representation.content;

/** Keeps display payloads independent of compiler AST implementation classes. */
public sealed interface RepresentationContent permits TextContent, TreeContent {}
