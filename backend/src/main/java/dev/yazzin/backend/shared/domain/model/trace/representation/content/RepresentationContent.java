package dev.yazzin.backend.shared.domain.model.trace.representation.content;

/** Keeps display payloads independent of compiler AST implementation classes. */
public sealed interface RepresentationContent permits TextContent, TreeContent {}
