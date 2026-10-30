package dev.yazzin.backend.domain.observation.compiler;

import dev.yazzin.backend.domain.model.compiler.ast.nodes.AstNode;
import dev.yazzin.backend.domain.model.compiler.binary.BinaryInstruction;
import dev.yazzin.backend.domain.model.compiler.binary.RenderedBinaryProgram;
import dev.yazzin.backend.domain.model.compiler.hack.*;
import dev.yazzin.backend.domain.model.compiler.jack.RenderedJackClass;
import dev.yazzin.backend.domain.model.compiler.optimization.AstOptimizationResult;
import dev.yazzin.backend.domain.model.compiler.source.SourceSpan;
import dev.yazzin.backend.domain.model.compiler.vm.RenderedVmModule;
import dev.yazzin.backend.domain.model.compiler.vm.VmBootstrap;
import dev.yazzin.backend.domain.model.compiler.vm.VmInstruction;
import java.util.List;
import java.util.Optional;

/**
 * Receives reports about JACK source, AST nodes and generated JACK, VM, Hack and binary code.
 * A trace observer uses these reports to collect fragments and their relationships. Default methods do nothing.
 */
public interface CompilationObserver {
    /** Ignores every callback when the caller does not need trace data. */
    CompilationObserver NONE = new CompilationObserver() {};

    /**
     * Reports a JACK source construct and its optional parent. The trace observer creates a JACK
     * fragment and links it to the parent with CONTAINS.
     */
    default void jackSourceObserved(SourceOccurrence occurrence, Optional<SourceOccurrence> parent) {}

    /** Reports a new AST node after its children. The trace observer creates its fragment and parent-child relations. */
    default void astNodeCreated(AstNode node) {}

    /**
     * Reports which AST node belongs to a JACK source construct. The trace observer connects their
     * fragments with MAPS_TO.
     */
    default void jackSourceAssociatedWithAstNode(SourceOccurrence occurrence, AstNode node) {}

    /** Reports that optimization kept all input AST nodes unchanged. */
    default void unchangedAstOptimizationObserved() {}

    /** Reports the ordered AST changes so each state can be traced. */
    default void astOptimizationsApplied(AstOptimizationResult optimizationResult) {}

    /** Reports generated JACK text, node ranges and parents so the trace observer can create and connect fragments. */
    default void jackClassRendered(RenderedJackClass renderedJackClass) {}

    /**
     * Reports a VM instruction, its module and the AST node it translates. The trace observer adds
     * MAPS_TO.
     */
    default void vmInstructionEmitted(String moduleName, VmInstruction instruction, AstNode cause) {}

    /** Reports a VM instruction without a direct AST mapping. Its containing VM block provides the AST connection. */
    default void vmInstructionEmittedWithoutAstMapping(String moduleName, VmInstruction instruction) {}

    /** Reports the instruction range generated for an AST node so it can be shown as a VM block. */
    default void vmBlockEmitted(AstNode cause, VmInstructionRange instructions) {}

    /**
     * Reports the text range for the same instruction object passed during emission. The span
     * excludes the newline.
     */
    default void vmInstructionRendered(VmInstruction instruction, SourceSpan span) {}

    /** Reports a complete VM module and its text so the trace observer can finish block and instruction relations. */
    default void vmModuleRendered(RenderedVmModule module) {}

    /** Reports a VM instruction from bundled OS code, which has no submitted JACK source or AST. */
    default void vmLibraryInstructionEmitted(String moduleName, VmInstruction instruction) {}

    /** Reports the ordered Hack instructions produced by one VM instruction. */
    default void hackMappingEmitted(VmInstruction cause, List<HackInstruction> instructions) {}

    /** Reports the VM code generated to start the program. This code has no submitted JACK source or AST. */
    default void vmBootstrapPrepared(VmBootstrap bootstrap) {}

    /** Reports stack initialization, which has no equivalent standard VM instruction. */
    default void hackStackInitializationEmitted(List<HackInstruction> instructions) {}

    /** Reports the rendered text range for the same Hack instruction object reported during code generation. */
    default void hackInstructionRendered(HackInstruction instruction, SourceSpan span) {}

    /** Reports the complete Hack text generated from the program, required OS code and optional bootstrap code. */
    default void hackProgramRendered(RenderedHackProgram program) {}

    /** Reports the A or C instruction that produced this machine word. Labels produce no words. */
    default void binaryInstructionEmitted(HackInstruction cause, BinaryInstruction instruction) {}

    /** Reports the exact 16-character range for the emitted machine word object. */
    default void binaryInstructionRendered(BinaryInstruction instruction, SourceSpan span) {}

    /** Reports the complete .hack document in ROM order. */
    default void binaryProgramRendered(RenderedBinaryProgram program) {}
}
