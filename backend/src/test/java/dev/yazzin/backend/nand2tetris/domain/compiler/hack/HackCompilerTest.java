package dev.yazzin.backend.nand2tetris.domain.compiler.hack;

import static dev.yazzin.backend.nand2tetris.infrastructure.mapping.LocalVmHackMappingAssumptions.assumeLocalMappingsAvailable;
import static org.assertj.core.api.Assertions.*;

import dev.yazzin.backend.nand2tetris.domain.exception.compiler.InvalidVmHackMappingException;
import dev.yazzin.backend.nand2tetris.domain.exception.compiler.VmLinkException;
import dev.yazzin.backend.nand2tetris.domain.model.hack.*;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.IntegerLiteralNode;
import dev.yazzin.backend.nand2tetris.domain.model.vm.*;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import dev.yazzin.backend.nand2tetris.domain.observation.trace.*;
import dev.yazzin.backend.nand2tetris.domain.service.hack.HackCompilerService;
import dev.yazzin.backend.nand2tetris.domain.service.hack.HackTextRenderingService;
import dev.yazzin.backend.nand2tetris.domain.service.vm.VmTextRenderingService;
import dev.yazzin.backend.nand2tetris.infrastructure.mapping.ClasspathVmHackMappingSource;
import dev.yazzin.backend.shared.domain.model.trace.fragment.FragmentId;
import dev.yazzin.backend.shared.domain.model.trace.relation.RelationType;
import dev.yazzin.backend.support.compiler.VmModuleTestFactory;
import java.util.*;
import org.junit.jupiter.api.*;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

@DisplayName("VM mapping expansion and instruction provenance")
class HackCompilerTest {
    private final HackCompilerService compiler =
            new HackCompilerService(new HackCompiler(), new HackTextRenderingService());
    private List<VmHackMapping> vmHackMappings;

    @Test
    @DisplayName("Isolated mapping compilation uses surrounding labels without translating them")
    void compilesOnlyTestedInstructionWithLabelContext() {
        // Arrange
        VmInstruction jump = new VmInstruction.Goto("Main.target");
        VmInstruction targetDeclaration = new VmInstruction.Label("Main.target");
        VmModule testModule = new VmModule("Main", List.of(jump, targetDeclaration));
        VmHackMapping inertMapping = new VmHackMapping("goto {label}", List.of("@0"));

        // Act
        RenderedHackProgram mappingProgram = compiler.compileMapping(testModule, inertMapping);

        // Assert
        assertThat(mappingProgram.text()).isEqualTo("@0");
    }

    @Test
    @DisplayName("An isolated mapping reports an invalid expanded address with its offending value")
    void rejectsInvalidExpandedAddress() {
        // Arrange
        VmInstruction push = new VmInstruction.Push(VmSegment.CONSTANT, 32767);
        VmModule testModule = new VmModule("Main", List.of(push));
        VmHackMapping mapping = new VmHackMapping("push constant {value}", List.of("@{value}0"));

        // Act
        Throwable failure = catchThrowable(() -> compiler.compileMapping(testModule, mapping));

        // Assert
        assertThat(failure)
                .isInstanceOf(InvalidVmHackMappingException.class)
                .hasMessageContaining("327670")
                .hasCauseInstanceOf(IllegalArgumentException.class);
    }

    @Test
    @DisplayName("Isolated mapping compilation still rejects unresolved VM targets")
    void rejectsMissingTargetInMappingContext() {
        // Arrange
        VmInstruction jump = new VmInstruction.Goto("Main.missing");
        VmModule testModule = new VmModule("Main", List.of(jump));
        VmHackMapping inertMapping = new VmHackMapping("goto {label}", List.of("@0"));

        // Act
        Throwable failure = catchThrowable(() -> compiler.compileMapping(testModule, inertMapping));

        // Assert
        assertThat(failure).isInstanceOf(VmLinkException.class).hasMessageContaining("Main.missing");
    }

    @Test
    @DisplayName("All local labels share a free suffix while VM labels remain unchanged")
    void suffixesWholeGroupsAcrossModules() {
        assumeLocalMappingsAvailable();

        // Arrange
        vmHackMappings = new ClasspathVmHackMappingSource().loadMappings();
        RenderedVmModule first = VmModuleTestFactory.renderModule(
                "One", new VmInstruction.Label("TRUE_0"), new VmInstruction.Arithmetic(VmArithmeticCommand.EQ));
        RenderedVmModule second =
                VmModuleTestFactory.renderModule("Two", new VmInstruction.Arithmetic(VmArithmeticCommand.EQ));
        VmProgram program = new VmProgram(List.of(first, second), List.of());

        // Act
        RenderedHackProgram output =
                compiler.compile(program.modules(), false, vmHackMappings, CompilationObserver.NONE);
        RenderedHackProgram repeated =
                compiler.compile(program.modules(), false, vmHackMappings, CompilationObserver.NONE);

        // Assert
        assertThat(output.text())
                .contains("(TRUE_0)", "(TRUE_1)", "@TRUE_1", "(END_1)", "@END_1", "(TRUE_2)", "(END_2)");
        assertThat(repeated).isEqualTo(output);
    }

    @Test
    @DisplayName("An operand named TRUE is not renamed as a local label")
    void substitutesOperandsAfterRenaming() {
        assumeLocalMappingsAvailable();

        // Arrange
        vmHackMappings = new ClasspathVmHackMappingSource().loadMappings();
        VmHackMapping replacement =
                new VmHackMapping("goto {target}", List.of("@{target}", "0;JMP", "(TRUE)", "@TRUE", "0;JMP"));
        RenderedVmModule module = VmModuleTestFactory.renderModule(
                "One", new VmInstruction.Label("TRUE"), new VmInstruction.Goto("TRUE"));

        // Act
        String output = compile(List.of(module), List.of(replacement)).text();

        // Assert
        assertThat(output).isEqualTo("(TRUE)\n@TRUE\n0;JMP\n(TRUE_0)\n@TRUE_0\n0;JMP");
    }

    @Test
    @DisplayName("Static variables keep module names across independent mapping sets")
    void isolatesStaticNamesAndMappingSets() {
        assumeLocalMappingsAvailable();

        // Arrange
        vmHackMappings = new ClasspathVmHackMappingSource().loadMappings();
        RenderedVmModule first = VmModuleTestFactory.renderModule(
                "One", new VmInstruction.Push(VmSegment.STATIC, 3), new VmInstruction.Push(VmSegment.CONSTANT, 7));
        RenderedVmModule second = VmModuleTestFactory.renderModule("Two", new VmInstruction.Pop(VmSegment.STATIC, 3));
        VmHackMapping replacement = new VmHackMapping("push constant {number}", List.of("@{number}", "D=A"));

        // Act
        RenderedHackProgram changed = compile(List.of(first, second), List.of(replacement));
        RenderedHackProgram original = compile(List.of(first, second), List.of());

        // Assert
        assertThat(changed.text()).contains("@One.3", "@Two.3");
        assertThat(changed.text()).contains("@7\nD=A\n@SP\nAM=M-1");
        assertThat(original.text()).contains("@7\nD=A\n@SP\nA=M\nM=D\n@SP\nM=M+1");
        assertThat(original.instructions()).hasSize(changed.instructions().size() + 5);
        assertThat(vmHackMappings).hasSize(32);
    }

    @Test
    @DisplayName("Static push and pop addresses use the current VM module")
    void usesModuleNameForStaticAddresses() {
        assumeLocalMappingsAvailable();

        // Arrange
        vmHackMappings = new ClasspathVmHackMappingSource().loadMappings();
        RenderedVmModule first = VmModuleTestFactory.renderModule(
                "Main", new VmInstruction.Push(VmSegment.STATIC, 3), new VmInstruction.Pop(VmSegment.STATIC, 3));
        RenderedVmModule second = VmModuleTestFactory.renderModule(
                "Other", new VmInstruction.Push(VmSegment.STATIC, 3), new VmInstruction.Pop(VmSegment.STATIC, 3));

        // Act
        String assembly = compiler.compile(List.of(first, second), false, vmHackMappings, CompilationObserver.NONE)
                .text();

        // Assert
        assertThat(assembly.lines().filter(line -> line.equals("@Main.3"))).hasSize(2);
        assertThat(assembly.lines().filter(line -> line.equals("@Other.3"))).hasSize(2);
        assertThat(assembly).doesNotContain("{class}", "@STATIC.");
    }

    @ParameterizedTest
    @ValueSource(strings = {"@{class}", "@{class}.{value}", "({class})", "@prefix.{class}.{index}"})
    @DisplayName("The class parameter is limited to static addresses with the declared index")
    void rejectsInvalidClassPlaceholder(String hackTemplateLine) {
        // Arrange
        VmHackMapping mapping = new VmHackMapping("push static {index}", List.of(hackTemplateLine));

        // Act
        Throwable failure = catchThrowable(() -> new MappingTemplate(mapping));

        // Assert
        assertThat(failure).isInstanceOf(IllegalArgumentException.class).hasMessageContaining("Class parameter");
    }

    @Test
    @DisplayName("The class parameter cannot be declared as a VM operand")
    void rejectsClassAsVmParameter() {
        // Arrange
        VmHackMapping mapping = new VmHackMapping("push static {class}", List.of("@{class}.{class}"));

        // Act
        Throwable failure = catchThrowable(() -> new MappingTemplate(mapping));

        // Assert
        assertThat(failure).isInstanceOf(IllegalArgumentException.class).hasMessageContaining("Reserved VM parameter");
    }

    @Test
    @DisplayName("The class parameter is unavailable to non-static VM commands")
    void rejectsClassForNonStaticCommand() {
        // Arrange
        VmHackMapping mapping = new VmHackMapping("push constant {value}", List.of("@{class}.{value}"));

        // Act
        Throwable failure = catchThrowable(() -> new MappingTemplate(mapping));

        // Assert
        assertThat(failure).isInstanceOf(IllegalArgumentException.class).hasMessageContaining("Class parameter");
    }

    @ParameterizedTest
    @ValueSource(strings = {"@{hidden}", "@MISSING", "D=Q", "(SP)", "@32768"})
    @DisplayName("Invalid templates fail before they can produce misleading assembly")
    void rejectsBadTemplate(String line) {
        assumeLocalMappingsAvailable();

        // Arrange
        vmHackMappings = new ClasspathVmHackMappingSource().loadMappings();
        VmHackMapping replacement = new VmHackMapping("push constant {value}", List.of(line));

        // Act
        Throwable failure = catchThrowable(() -> compile(List.of(), List.of(replacement)));

        // Assert
        assertThat(failure).isInstanceOf(InvalidVmHackMappingException.class);
    }

    @Test
    @DisplayName("Invalid Hack syntax reports the template line and parser cause")
    void reportsInvalidHackTemplateLine() {
        assumeLocalMappingsAvailable();

        // Arrange
        vmHackMappings = new ClasspathVmHackMappingSource().loadMappings();
        VmHackMapping mapping = new VmHackMapping("push constant {value}", List.of("  @{value}! // invalid"));

        // Act
        Throwable failure = catchThrowable(() -> compile(List.of(), List.of(mapping)));

        // Assert
        assertThat(failure)
                .isInstanceOf(InvalidVmHackMappingException.class)
                .hasMessageContaining("  @{value}! // invalid")
                .hasCauseInstanceOf(IllegalArgumentException.class);
    }

    @Test
    @DisplayName("Duplicate labels and unresolved VM jumps are reported as link errors")
    void rejectsBrokenVmSymbols() {
        assumeLocalMappingsAvailable();

        // Arrange
        vmHackMappings = new ClasspathVmHackMappingSource().loadMappings();
        RenderedVmModule duplicate = VmModuleTestFactory.renderModule(
                "One", new VmInstruction.Label("SAME"), new VmInstruction.Label("SAME"));
        RenderedVmModule missing = VmModuleTestFactory.renderModule("One", new VmInstruction.Goto("MISSING"));

        // Act
        Throwable duplicateFailure = catchThrowable(() -> compile(List.of(duplicate), List.of()));
        Throwable jumpFailure = catchThrowable(() -> compile(List.of(missing), List.of()));

        // Assert
        assertThat(duplicateFailure).isInstanceOf(VmLinkException.class).hasMessageContaining("SAME");
        assertThat(jumpFailure).isInstanceOf(VmLinkException.class).hasMessageContaining("MISSING");
    }

    @Test
    @DisplayName("Missing function targets fail even when bootstrap is disabled")
    void rejectsUnresolvedCallsWithoutBootstrap() {
        assumeLocalMappingsAvailable();

        // Arrange
        vmHackMappings = new ClasspathVmHackMappingSource().loadMappings();
        RenderedVmModule module = VmModuleTestFactory.renderModule("One", new VmInstruction.Call("Math.multiply", 2));

        // Act
        Throwable failure = catchThrowable(() -> compile(List.of(module), List.of()));

        // Assert
        assertThat(failure).isInstanceOf(VmLinkException.class).hasMessageContaining("Math.multiply");
    }

    @Test
    @DisplayName("Equal VM objects keep separate Hack blocks and exact rendered ranges")
    void preservesInstructionIdentity() {
        assumeLocalMappingsAvailable();

        // Arrange
        vmHackMappings = new ClasspathVmHackMappingSource().loadMappings();
        VmInstruction first = new VmInstruction.Push(VmSegment.CONSTANT, 7);
        VmInstruction second = new VmInstruction.Push(VmSegment.CONSTANT, 7);
        RenderedVmModule module = VmModuleTestFactory.renderModule(
                "One", first, second, new VmInstruction.Arithmetic(VmArithmeticCommand.EQ));
        CompilationTraceObserver observer = new CompilationTraceObserver();
        IntegerLiteralNode origin = new IntegerLiteralNode(7);
        observer.astNodeCreated(origin);
        for (VmInstruction instruction : module.module().instructions()) {
            observer.vmInstructionEmitted(module.module().moduleName(), instruction, origin);
        }
        new VmTextRenderingService().render(module.module(), observer);

        // Act
        RenderedHackProgram program = compiler.compile(List.of(module), false, vmHackMappings, observer);
        CompilationObservations collected = observer.assembleCompilationObservations();

        // Assert
        assertThat(collected.hackBlocks()).hasSize(3);
        List<HackInstruction> groupedInstructions = collected.hackBlocks().stream()
                .flatMap(block -> block.instructions().stream())
                .toList();
        assertThat(program.instructions())
                .zipSatisfy(
                        groupedInstructions,
                        (programInstruction, observedInstruction) ->
                                assertThat(programInstruction).isSameAs(observedInstruction));
        // A line inside an expansion is part of the mapping, not an independent translation of its VM
        // command.
        List<FragmentId> vmFragmentIds = collected.vmInstructions().stream()
                .map(instruction -> instruction.fragment().id())
                .toList();
        assertThat(collected.relations())
                .filteredOn(relation -> relation.type() == RelationType.MAPS_TO
                        && relation.sources().stream().anyMatch(vmFragmentIds::contains))
                .hasSize(3)
                .allSatisfy(relation -> assertThat(collected.hackBlocks())
                        .anyMatch(block ->
                                relation.targets().contains(block.fragment().id())));
        assertThat(collected.vmInstructions().get(0).instruction()).isSameAs(first);
        assertThat(collected.vmInstructions().get(1).instruction()).isSameAs(second);
        for (int index = 0; index < 2; index++) {
            FragmentId source = collected.vmInstructions().get(index).fragment().id();
            FragmentId target = collected.hackBlocks().get(index).fragment().id();
            assertThat(collected.relations()).anySatisfy(relation -> {
                assertThat(relation.type()).isEqualTo(RelationType.MAPS_TO);
                assertThat(relation.sources()).containsExactly(source);
                assertThat(relation.targets()).containsExactly(target);
            });
        }
        assertThat(collected.hackInstructions()).allSatisfy(observed -> {
            String text = program.text()
                    .substring(
                            observed.textSpan().startOffset(),
                            observed.textSpan().endOffset() + 1);
            assertThat(text).doesNotContain("\n").isNotEmpty();
            assertThat(program.instructions()).anyMatch(instruction -> instruction == observed.instruction());
        });
        Set<FragmentId> hackInstructionIds = collected.hackInstructions().stream()
                .map(instruction -> instruction.fragment().id())
                .collect(java.util.stream.Collectors.toSet());
        assertThat(collected.relations().stream().filter(relation -> relation.type() == RelationType.MAPS_TO))
                .noneSatisfy(relation -> assertThat(relation.targets()).anyMatch(hackInstructionIds::contains));
    }

    @Test
    @DisplayName("A function in class STATIC remains a call target rather than a static variable")
    void preservesStaticNamedClass() {
        assumeLocalMappingsAvailable();

        // Arrange
        vmHackMappings = new ClasspathVmHackMappingSource().loadMappings();
        RenderedVmModule module = VmModuleTestFactory.renderModule(
                "Other",
                new VmInstruction.Call("STATIC.value", 0),
                new VmInstruction.Function("STATIC.value", 0),
                new VmInstruction.Return());

        // Act
        String assembly = compile(List.of(module), List.of()).text();

        // Assert
        assertThat(assembly).contains("@STATIC.value\n", "(STATIC.value)\n").doesNotContain("@Other.value");
    }

    @Test
    @DisplayName("Missing and duplicate rule variants fail even for an empty compilation")
    void requiresExactlyOneRulePerVariant() {
        assumeLocalMappingsAvailable();

        // Arrange
        vmHackMappings = new ClasspathVmHackMappingSource().loadMappings();
        VmProgram empty = new VmProgram(List.of(), List.of());
        List<VmHackMapping> duplicated = new ArrayList<>(vmHackMappings);
        duplicated.add(vmHackMappings.getFirst());
        VmHackMapping duplicateLabel = new VmHackMapping("eq", List.of("(TRUE)", "(TRUE)"));

        // Act
        Throwable missing = catchThrowable(() -> compiler.compile(
                empty.modules(), false, vmHackMappings.subList(1, vmHackMappings.size()), CompilationObserver.NONE));
        Throwable duplicate =
                catchThrowable(() -> compiler.compile(empty.modules(), false, duplicated, CompilationObserver.NONE));
        Throwable label = catchThrowable(() -> compile(List.of(), List.of(duplicateLabel)));

        // Assert
        assertThat(missing).isInstanceOf(InvalidVmHackMappingException.class).hasMessageContaining("32");
        assertThat(duplicate).isInstanceOf(InvalidVmHackMappingException.class).hasMessageContaining("duplicate");
        assertThat(label).isInstanceOf(InvalidVmHackMappingException.class).hasMessageContaining("duplicate local");
    }

    /** Uses no observer so these tests also cover the compiler's no-op observation path. */
    private RenderedHackProgram compile(List<RenderedVmModule> modules, List<VmHackMapping> customMappings) {
        List<VmHackMapping> selectedMappings = new ArrayList<>(vmHackMappings);
        for (VmHackMapping replacement : customMappings) {
            String command = replacement.vm().split(" ")[0];
            String segment =
                    replacement.vm().startsWith("push ") ? replacement.vm().split(" ")[1] : "";
            selectedMappings.removeIf(mapping -> mapping.vm().split(" ")[0].equals(command)
                    && (segment.isEmpty() || mapping.vm().split(" ")[1].equals(segment)));
            selectedMappings.add(replacement);
        }
        return compiler.compile(modules, false, selectedMappings, CompilationObserver.NONE);
    }
}
