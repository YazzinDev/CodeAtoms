package dev.yazzin.backend.domain.service.trace;

import dev.yazzin.backend.domain.model.compiler.hack.HackInstruction;
import dev.yazzin.backend.domain.model.compiler.source.SourceSpan;
import dev.yazzin.backend.domain.model.compiler.vm.RenderedVmModule;
import dev.yazzin.backend.domain.model.trace.fragment.Fragment;
import dev.yazzin.backend.domain.model.trace.fragment.HackFragmentType;
import dev.yazzin.backend.domain.model.trace.representation.*;
import dev.yazzin.backend.domain.model.trace.representation.content.*;
import dev.yazzin.backend.domain.observation.trace.*;
import java.util.*;

/** Projects shared Hack output and VM code from the OS and program startup. */
public final class HackRepresentationProjectionService {
    /** Retains the one common Hack text. File ownership follows the incoming VM relations. */
    public Representation project(CollectedCompilation collected) {
        List<Fragment> fragments = new ArrayList<>();
        List<FragmentTextMapping> mappings = new ArrayList<>();
        Map<HackInstruction, SourceSpan> spans = new IdentityHashMap<>();
        for (HackInstructionFragment observed : collected.hackInstructions()) {
            fragments.add(observed.fragment());
            mappings.add(textMapping(observed.fragment(), observed.textSpan()));
            if (observed.fragment().type() == HackFragmentType.A_INSTRUCTION
                    || observed.fragment().type() == HackFragmentType.C_INSTRUCTION
                    || observed.fragment().type() == HackFragmentType.LABEL) {
                spans.put(observed.instruction(), observed.textSpan());
            }
        }
        for (HackBlockFragment observed : collected.hackBlocks()) {
            List<HackInstruction> instructions = observed.block().instructions();
            SourceSpan first = spans.get(instructions.getFirst());
            SourceSpan last = spans.get(instructions.getLast());
            SourceSpan span = new SourceSpan(first.startOffset(), last.endOffset());
            fragments.add(observed.fragment());
            mappings.add(textMapping(observed.fragment(), span));
        }
        TextContent content =
                new TextContent(collected.hackProgram().orElseThrow().text(), mappings);
        return new Representation(new RepresentationId("HACK"), Stage.HACK, 3, content, fragments, Optional.empty());
    }

    /** Stored OS modules have VM fragments but no submitted JACK source or AST. */
    public Representation projectLibrary(RenderedVmModule module, CollectedCompilation collected) {
        RepresentationId id = new RepresentationId("VM_OS_" + module.module().moduleName());
        return projectSupportingVm(module, id, collected, false);
    }

    /** Startup VM has its own representation without a submitted source file. */
    public Representation projectBootstrap(RenderedVmModule module, CollectedCompilation collected) {
        RepresentationId id = new RepresentationId("VM_BOOTSTRAP");
        return projectSupportingVm(module, id, collected, true);
    }

    /** Uses observed VM fragments and renderer ranges for code outside the submitted files. */
    private Representation projectSupportingVm(
            RenderedVmModule module,
            RepresentationId id,
            CollectedCompilation collected,
            boolean includeBootstrapRoot) {
        List<Fragment> fragments = new ArrayList<>();
        List<FragmentTextMapping> mappings = new ArrayList<>();
        for (VmInstructionFragment observed : collected.vmInstructions()) {
            if (!observed.moduleName().equals(module.module().moduleName())) continue;
            fragments.add(observed.fragment());
            mappings.add(textMapping(observed.fragment(), observed.textSpan()));
        }
        if (includeBootstrapRoot) {
            Fragment bootstrapRoot = collected.vmBootstrapRootFragment().orElseThrow();
            fragments.add(bootstrapRoot);
            mappings.add(
                    textMapping(bootstrapRoot, new SourceSpan(0, module.text().length() - 1)));
        }
        TextContent content = new TextContent(module.text(), mappings);
        return new Representation(id, Stage.VM, 2, content, fragments, Optional.empty());
    }

    /** Uses the renderer's inclusive character offsets for both instructions and blocks. */
    private FragmentTextMapping textMapping(Fragment fragment, SourceSpan span) {
        TextRange range = new TextRange(span.startOffset(), span.endOffset());
        return new FragmentTextMapping(fragment.id(), List.of(range));
    }
}
