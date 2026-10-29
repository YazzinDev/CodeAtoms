package dev.yazzin.backend.domain.observation.compiler;

import dev.yazzin.backend.domain.model.compiler.ast.nodes.AstNode;
import dev.yazzin.backend.domain.model.compiler.binary.BinaryInstruction;
import dev.yazzin.backend.domain.model.compiler.binary.RenderedBinaryProgram;
import dev.yazzin.backend.domain.model.compiler.hack.*;
import dev.yazzin.backend.domain.model.compiler.source.SourceSpan;
import dev.yazzin.backend.domain.model.compiler.vm.RenderedVmModule;
import dev.yazzin.backend.domain.model.compiler.vm.VmBootstrap;
import dev.yazzin.backend.domain.model.compiler.vm.VmInstruction;
import java.util.List;
import java.util.Optional;

/**
 * Callbacks used by the compiler to report source constructs and output through binary. Default
 * methods do nothing.
 */
public interface CompilationObserver {
    /** Ignores every callback when the caller does not need trace data. */
    CompilationObserver NONE = new CompilationObserver() {};

    /**
     * Reports a JACK source construct and its optional parent. The trace observer creates a JACK
     * fragment and links it to the parent with CONTAINS.
     */
    default void jackSourceObserved(SourceOccurrence occurrence, Optional<SourceOccurrence> parent) {}

    /** Reports a new AST node. The trace observer creates its AST fragment. */
    default void astNodeCreated(AstNode node) {}

    /**
     * Reports which AST node belongs to a JACK source construct. The trace observer connects their
     * fragments with MAPS_TO.
     */
    default void jackSourceAssociatedWithAstNode(SourceOccurrence occurrence, AstNode node) {}

    /**
     * Reports a VM instruction, its module and the AST node it translates. The trace observer adds
     * MAPS_TO.
     */
    default void vmInstructionEmitted(String moduleName, VmInstruction instruction, AstNode cause) {}

    /** Reports a structural VM instruction that inherits its source context from its block. */
    default void vmInstructionEmittedWithoutAstMapping(String moduleName, VmInstruction instruction) {}

    /** Reports the instruction range generated for an AST node so it can be shown as a VM block. */
    default void vmBlockEmitted(AstNode cause, VmInstructionRange instructions) {}

    /**
     * Reports the text range for the same instruction object passed during emission. The span
     * excludes the newline.
     */
    default void vmInstructionRendered(VmInstruction instruction, SourceSpan span) {}

    /** Reports a complete VM module and its text so the trace can reuse that output. */
    default void vmModuleRendered(RenderedVmModule module) {}

    /** Reports a stored OS instruction without inventing an AST source. */
    default void vmLibraryInstructionEmitted(String moduleName, VmInstruction instruction) {}

    /** Reports the ordered Hack instructions produced by one VM instruction. */
    default void hackMappingEmitted(VmInstruction cause, List<HackInstruction> instructions) {}

    /** Reports the prepared VM startup without claiming a JACK or AST source. */
    default void vmBootstrapPrepared(VmBootstrap bootstrap) {}

    /** Reports stack initialization, which has no equivalent standard VM instruction. */
    default void hackStackInitializationEmitted(List<HackInstruction> instructions) {}

    /** Stores the exact text range for the same Hack instruction object reported at emission. */
    default void hackInstructionRendered(HackInstruction instruction, SourceSpan span) {}

    /** Reports the common assembly output after all selected modules have been translated. */
    default void hackProgramRendered(RenderedHackProgram program) {}

    /** Reports the A or C instruction that produced this machine word. Labels produce no words. */
    default void binaryInstructionEmitted(HackInstruction cause, BinaryInstruction instruction) {}

    /** Reports the exact 16-character range for the emitted machine word object. */
    default void binaryInstructionRendered(BinaryInstruction instruction, SourceSpan span) {}

    /** Reports the complete .hack document in ROM order. */
    default void binaryProgramRendered(RenderedBinaryProgram program) {}
}
