package dev.yazzin.backend.domain.service.trace;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

import dev.yazzin.backend.application.model.CompilationOutcome;
import dev.yazzin.backend.application.service.CompilationService;
import dev.yazzin.backend.domain.exception.compiler.HackAssemblyException;
import dev.yazzin.backend.domain.model.compiler.hack.VmHackMapping;
import dev.yazzin.backend.domain.model.compiler.source.SourceDocument;
import dev.yazzin.backend.domain.model.trace.CompilationTrace;
import dev.yazzin.backend.domain.model.trace.fragment.*;
import dev.yazzin.backend.domain.model.trace.relation.Relation;
import dev.yazzin.backend.domain.model.trace.relation.RelationType;
import dev.yazzin.backend.domain.model.trace.representation.*;
import dev.yazzin.backend.domain.model.trace.representation.content.*;
import dev.yazzin.backend.support.source.JackSourceTestFactory;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.CompletableFuture;
import java.util.stream.IntStream;
import java.util.stream.Stream;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

@DisplayName("Real compiler traces with per-file representations and exact fragment structure")
class CompilationTraceProjectionTest {
    private final CompilationService service = TraceProjectionTestFactory.service();

    @Test
    @DisplayName("An unchanged final AST has distinct fragments and owns both generated JACK and VM mappings")
    void projectsUnchangedFinalState() {
        //Arrange
        SourceDocument source =
                new SourceDocument("Renamed.jack", "class Example { function int value() { return 32767 + 32767; } }");

        //Act
        CompilationTrace trace = compile(List.of(source));

        //Assert
        Representation originalAst = trace.representations().get(1);
        Representation optimizedAst = trace.representations().get(2);
        Representation optimizedJack = trace.representations().get(3);
        Representation vm = trace.representations().get(4);
        assertThat(optimizedAst.stage()).isEqualTo(Stage.OPTIMIZED_AST);
        assertThat(optimizedJack.stage()).isEqualTo(Stage.OPTIMIZED_JACK);
        assertThat(optimizedJack.sequenceNumber()).isEqualTo(optimizedAst.sequenceNumber());
        assertThat(optimizedJack.sourceFile()).contains("Renamed.jack");
        assertThat(optimizedAst.fragments()).hasSameSizeAs(originalAst.fragments());
        List<FragmentId> finalIds = originalAst.fragments().stream()
                .map(fragment -> mappedTarget(trace, fragment.id(), optimizedAst, fragment.type()))
                .toList();
        assertThat(finalIds)
                .doesNotHaveDuplicates()
                .containsExactlyElementsOf(
                        optimizedAst.fragments().stream().map(Fragment::id).toList());
        assertThat(finalIds)
                .doesNotContainAnyElementsOf(
                        originalAst.fragments().stream().map(Fragment::id).toList());
        assertThat(trace.relations()).noneMatch(relation -> relation.type() == RelationType.OPTIMIZED_TO);
        assertThat(((TextContent) optimizedJack.content()).text()).isEqualTo("""
                class Example {

                    function int value() {
                        return (32767 + 32767);
                    }
                }""");
        List<FragmentId> literals = optimizedAst.fragments().stream()
                .filter(fragment -> fragment.type() == AstFragmentType.INTEGER_CONSTANT_NODE)
                .map(Fragment::id)
                .toList();
        assertThat(literals).hasSize(2);
        List<FragmentId> jackLiterals = literals.stream()
                .map(fragmentId -> mappedTarget(trace, fragmentId, optimizedJack, JackFragmentType.INTEGER_CONSTANT))
                .toList();
        assertThat(jackLiterals).doesNotHaveDuplicates();
        assertThat(jackLiterals)
                .allSatisfy(fragmentId ->
                        assertThat(selectedText(optimizedJack, fragmentId)).isEqualTo("32767"));
        List<FragmentId> vmLiterals = literals.stream()
                .map(fragmentId -> mappedTarget(trace, fragmentId, vm, VmFragmentType.MEMORY_ACCESS_INSTRUCTION))
                .toList();
        assertThat(vmLiterals).doesNotHaveDuplicates();
        assertThat(vmLiterals)
                .allSatisfy(
                        fragmentId -> assertThat(selectedText(vm, fragmentId)).isEqualTo("push constant 32767"));
        List<FragmentId> vmIds = vm.fragments().stream().map(Fragment::id).toList();
        List<FragmentId> precedingIds = Stream.concat(
                        originalAst.fragments().stream(), optimizedJack.fragments().stream())
                .map(Fragment::id)
                .toList();
        assertThat(trace.relations())
                .noneMatch(relation -> relation.sources().stream().anyMatch(precedingIds::contains)
                        && relation.targets().stream().anyMatch(vmIds::contains));
    }

    @Test
    @DisplayName("Empty blocks and implicit receivers keep AST fragments without invented JACK text fragments")
    void projectsOnlyWrittenJackNodes() {
        //Arrange
        SourceDocument source = new SourceDocument(
                "Example.jack", "class Example { method void run() { if (true) {} do run(); return; } }");

        //Act
        CompilationTrace trace = compile(List.of(source));

        //Assert
        Representation optimizedAst = trace.representations().get(2);
        Representation optimizedJack = trace.representations().get(3);
        assertThat(optimizedAst.fragments())
                .filteredOn(fragment -> fragment.type() == AstFragmentType.STATEMENT_BLOCK_NODE)
                .hasSize(2);
        assertThat(optimizedJack.fragments())
                .filteredOn(fragment -> fragment.type() == JackFragmentType.STATEMENT_BLOCK)
                .hasSize(1);
        assertThat(optimizedAst.fragments())
                .filteredOn(fragment -> fragment.type() == AstFragmentType.KEYWORD_CONSTANT_NODE)
                .hasSize(2);
        assertThat(optimizedJack.fragments())
                .filteredOn(fragment -> fragment.type() == JackFragmentType.KEYWORD_CONSTANT)
                .hasSize(1);
        assertThat(((TextContent) optimizedJack.content()).text()).contains("do run();");
    }

    @Test
    @DisplayName("Nested expressions keep exact VM blocks and equal-range blocks keep their AST order")
    void projectsNestedExpressionBlocks() {
        //Arrange
        String code = "class Main {\r\n function int compute() { return 32767 + 32767 - 1; }\r\n}";
        SourceDocument source = new SourceDocument("Renamed.jack", code);

        //Act
        CompilationTrace trace = compile(List.of(source));

        //Assert
        Representation jack = trace.representations().get(0);
        Representation ast = trace.representations().get(1);
        Representation vm = trace.representations().get(4);
        assertThat(trace.representations().subList(0, 5))
                .extracting(Representation::sourceFile)
                .containsOnly(Optional.of("Renamed.jack"));
        assertThat(((TextContent) jack.content()).text()).isEqualTo(code);
        assertThat(((TextContent) vm.content()).text())
                .isEqualTo(
                        "function Main.compute 0\npush constant 32767\npush constant 32767\nadd\npush constant 1\nsub\nreturn");
        FragmentId inner = findSource(jack, JackFragmentType.BINARY_EXPRESSION, "32767 + 32767");
        FragmentId outer = findSource(jack, JackFragmentType.BINARY_EXPRESSION, "32767 + 32767 - 1");
        FragmentId innerAst = mappedTarget(trace, inner, ast, AstFragmentType.BINARY_EXPRESSION_NODE);
        FragmentId outerAst = mappedTarget(trace, outer, ast, AstFragmentType.BINARY_EXPRESSION_NODE);
        Representation optimizedAst = trace.representations().get(2);
        FragmentId innerFinal = mappedTarget(trace, innerAst, optimizedAst, AstFragmentType.BINARY_EXPRESSION_NODE);
        FragmentId outerFinal = mappedTarget(trace, outerAst, optimizedAst, AstFragmentType.BINARY_EXPRESSION_NODE);
        FragmentId innerVm = mappedTarget(trace, innerFinal, vm, VmFragmentType.VM_INSTRUCTION_BLOCK);
        FragmentId outerVm = mappedTarget(trace, outerFinal, vm, VmFragmentType.VM_INSTRUCTION_BLOCK);
        assertThat(selectedText(vm, innerVm)).isEqualTo("push constant 32767\npush constant 32767\nadd");
        assertThat(selectedText(vm, outerVm))
                .isEqualTo("push constant 32767\npush constant 32767\nadd\npush constant 1\nsub");
        assertContains(trace, outerAst, innerAst);
        assertContains(trace, outerVm, innerVm);
        FragmentId blockSource = findSource(jack, JackFragmentType.STATEMENT_BLOCK, "return 32767 + 32767 - 1;");
        FragmentId returnSource = findSource(jack, JackFragmentType.RETURN_STATEMENT, "return 32767 + 32767 - 1;");
        FragmentId blockAst = mappedTarget(trace, blockSource, ast, AstFragmentType.STATEMENT_BLOCK_NODE);
        FragmentId returnAst = mappedTarget(trace, returnSource, ast, AstFragmentType.RETURN_STATEMENT_NODE);
        FragmentId blockFinal = mappedTarget(trace, blockAst, optimizedAst, AstFragmentType.STATEMENT_BLOCK_NODE);
        FragmentId returnFinal = mappedTarget(trace, returnAst, optimizedAst, AstFragmentType.RETURN_STATEMENT_NODE);
        FragmentId blockVm = mappedTarget(trace, blockFinal, vm, VmFragmentType.VM_INSTRUCTION_BLOCK);
        FragmentId returnVm = mappedTarget(trace, returnFinal, vm, VmFragmentType.VM_INSTRUCTION_BLOCK);
        assertThat(selectedText(vm, blockVm)).isEqualTo(selectedText(vm, returnVm));
        assertContains(trace, blockVm, returnVm);
        assertContains(trace, returnVm, outerVm);
    }

    @ParameterizedTest
    @ValueSource(booleans = {false, true})
    @DisplayName("Two files retain their own texts, local offsets and original filenames in either order")
    void separatesFiles(boolean reversed) {
        //Arrange
        List<SourceDocument> original = JackSourceTestFactory.twoClassProgram();
        List<SourceDocument> sources = reversed ? original.reversed() : original;

        //Act
        CompilationTrace trace = compile(sources);

        //Assert
        assertThat(trace.representations().stream()
                        .filter(rep -> rep.sourceFile().isPresent()))
                .hasSize(10);
        for (int sourceIndex = 0; sourceIndex < sources.size(); sourceIndex++) {
            SourceDocument source = sources.get(sourceIndex);
            List<Representation> fileRepresentations =
                    trace.representations().subList(sourceIndex * 5, sourceIndex * 5 + 5);
            assertThat(fileRepresentations)
                    .extracting(Representation::stage)
                    .containsExactly(Stage.JACK, Stage.AST, Stage.OPTIMIZED_AST, Stage.OPTIMIZED_JACK, Stage.VM);
            assertThat(fileRepresentations)
                    .extracting(Representation::sequenceNumber)
                    .containsExactly(0, 1, 2, 2, 3);
            assertThat(fileRepresentations)
                    .extracting(Representation::sourceFile)
                    .containsOnly(Optional.of(source.sourceFileName()));
            TextContent jackText = (TextContent) fileRepresentations.getFirst().content();
            assertThat(jackText.text()).isEqualTo(source.sourceCode());
            assertThat(jackText.fragmentMappings()
                            .getFirst()
                            .ranges()
                            .getFirst()
                            .startOffset())
                    .isZero();
            assertThat(((TreeContent) fileRepresentations.get(1).content()).roots())
                    .hasSize(1);
        }
    }

    @Test
    @DisplayName("A class without functions still exports its JACK and AST plus an empty VM module")
    void projectsEmptyClass() {
        //Arrange
        SourceDocument source = new SourceDocument("Storage.jack", "class Storage { field int x, y; }");

        //Act
        CompilationTrace trace = compile(List.of(source));

        //Assert
        Representation vm = trace.representations().get(4);
        assertThat(vm.fragments()).isEmpty();
        assertThat(vm.content()).isEqualTo(new TextContent("", List.of()));
        assertThat(trace.representations().get(1).fragments()).hasSize(3);
    }

    @ParameterizedTest
    @CsvSource({"Seven, Main.jack", "ConvertToBin, Main.jack", "Square, Main.jack Square.jack SquareGame.jack"})
    @DisplayName("Official programs that fit Hack ROM produce a complete validated binary trace")
    void projectsOfficialPrograms(String program, String fileNames) {
        //Arrange
        List<SourceDocument> sources = JackSourceTestFactory.officialProgram(program, fileNames.split(" "));

        //Act
        CompilationTrace trace = compile(sources);

        //Assert
        assertThat(trace.representations().stream()
                        .filter(rep -> rep.sourceFile().isPresent()))
                .hasSizeGreaterThanOrEqualTo(sources.size() * 5);
        assertThat(trace.representations().getLast().stage()).isEqualTo(Stage.BINARY);
        assertThat(trace.relations()).isNotEmpty();
    }

    @ParameterizedTest
    @CsvSource({"Average, Main.jack", "ComplexArrays, Main.jack", "Pong, Main.jack Ball.jack Bat.jack PongGame.jack"})
    @DisplayName("Oversized official programs report the ROM limit instead of returning partial traces")
    void rejectsProgramsBeyondRom(String program, String fileNames) {
        //Arrange
        List<SourceDocument> sources = JackSourceTestFactory.officialProgram(program, fileNames.split(" "));

        //Act
        Throwable failure = catchThrowable(() -> service.compile(sources));

        //Assert
        assertThat(failure).isInstanceOf(HackAssemblyException.class).hasMessageContaining("32768 ROM");
    }

    @Test
    @DisplayName("Focused language fixtures cover every AST form in trace projection")
    void projectsFocusedPrograms() {
        //Arrange
        List<SourceDocument> sources = List.of(
                        "Arrays",
                        "Counter",
                        "Flow",
                        "Marker",
                        "Operators",
                        "Text",
                        "StaticMain",
                        "StaticHelper",
                        "LabelMain",
                        "LabelHelper")
                .stream()
                .map(name -> JackSourceTestFactory.vmProgram(name + ".jack"))
                .toList();

        //Act
        CompilationTrace trace = compile(sources);

        //Assert
        assertThat(trace.representations().stream()
                        .filter(rep -> rep.sourceFile().isPresent()))
                .hasSizeGreaterThanOrEqualTo(sources.size() * 5);
        assertThat(trace.representations().getLast().stage()).isEqualTo(Stage.BINARY);
    }

    @Test
    @DisplayName("Repeated and concurrent calls on one service produce independent identical traces")
    void isolatesRuns() {
        //Arrange
        List<SourceDocument> sources = JackSourceTestFactory.twoClassProgram();
        CompilationTrace expected = compile(sources);

        //Act
        List<CompletableFuture<CompilationTrace>> pending = IntStream.range(0, 4)
                .mapToObj(index -> CompletableFuture.supplyAsync(() -> compile(sources)))
                .toList();
        List<CompilationTrace> traces =
                pending.stream().map(CompletableFuture::join).toList();

        //Assert
        assertThat(traces)
                .allSatisfy(trace -> assertThat(trace).isEqualTo(expected).isNotSameAs(expected));
    }

    @Test
    @DisplayName("Replacement lengths change actual Hack block ranges and keep VM provenance")
    void projectsReplacedMappingRanges() {
        //Arrange
        SourceDocument source =
                new SourceDocument("Helper.jack", "class Helper { function int value() { return 7; } }");
        VmHackMapping replacement = new VmHackMapping(
                "push constant {number}", List.of("@{number}", "D=A", "@SP", "M=M+1", "A=M-1", "M=D"));

        //Act
        CompilationOutcome.Success outcome =
                (CompilationOutcome.Success) service.compile(List.of(source), List.of(replacement));
        CompilationTrace trace = outcome.trace();

        //Assert
        Representation vm = trace.representations().get(4);
        Representation hack = trace.representations().stream()
                .filter(rep -> rep.stage() == Stage.HACK)
                .findFirst()
                .orElseThrow();
        FragmentId push = vm.fragments().stream()
                .filter(fragment -> fragment.type() == VmFragmentType.MEMORY_ACCESS_INSTRUCTION)
                .map(Fragment::id)
                .filter(id -> selectedText(vm, id).equals("push constant 7"))
                .findFirst()
                .orElseThrow();
        FragmentId block = mappedTarget(trace, push, hack, HackFragmentType.HACK_INSTRUCTION_BLOCK);
        assertThat(selectedText(hack, block)).isEqualTo("@7\nD=A\n@SP\nM=M+1\nA=M-1\nM=D");
        assertThat(hack.sourceFile()).isEmpty();
        assertThat(hack.sequenceNumber()).isEqualTo(4);
        assertThat(trace.relations().stream()
                        .filter(relation -> relation.type() == RelationType.CONTAINS)
                        .filter(relation -> relation.sources().contains(block)))
                .hasSize(6);
    }

    @Test
    @DisplayName("Bootstrap block contains its VM instructions and maps to stack initialization")
    void projectsBootstrapAndLibraryOrigins() {
        //Arrange
        SourceDocument source = new SourceDocument("Start.jack", "class Main { function void main() { return; } }");

        //Act
        CompilationTrace trace = compile(List.of(source));

        //Assert
        Representation projectVm = trace.representations().stream()
                .filter(rep -> rep.id().value().equals("VM_0"))
                .findFirst()
                .orElseThrow();
        assertThat(projectVm.sourceFile()).contains("Start.jack");
        assertThat(((TextContent) projectVm.content()).text())
                .isEqualTo("function Main.main 0\npush constant 0\nreturn");
        Representation hack = trace.representations().stream()
                .filter(rep -> rep.stage() == Stage.HACK)
                .findFirst()
                .orElseThrow();
        TextContent content = (TextContent) hack.content();
        assertThat(content.text()).startsWith("@256\nD=A\n@SP\nM=D\n").contains("@Sys.init\n");
        FragmentId bootstrap = hack.fragments().stream()
                .filter(fragment -> fragment.type() == HackFragmentType.HACK_INSTRUCTION_BLOCK)
                .map(Fragment::id)
                .filter(id -> selectedText(hack, id).startsWith("@256\n"))
                .findFirst()
                .orElseThrow();
        assertThat(selectedText(hack, bootstrap)).isEqualTo("@256\nD=A\n@SP\nM=D");
        Representation startupVm = trace.representations().stream()
                .filter(rep -> rep.id().value().equals("VM_BOOTSTRAP"))
                .findFirst()
                .orElseThrow();
        assertThat(startupVm.sourceFile()).isEmpty();
        assertThat(startupVm.sequenceNumber()).isEqualTo(3);
        assertThat(((TextContent) startupVm.content()).text())
                .isEqualTo("call Sys.init 0\nlabel BOOTSTRAP_END_0\ngoto BOOTSTRAP_END_0");
        assertThat(startupVm.fragments()).hasSize(4);
        FragmentId bootstrapBlock = startupVm.fragments().stream()
                .filter(fragment -> fragment.type() == VmFragmentType.VM_INSTRUCTION_BLOCK)
                .map(Fragment::id)
                .findFirst()
                .orElseThrow();
        assertThat(selectedText(startupVm, bootstrapBlock)).isEqualTo(((TextContent) startupVm.content()).text());
        assertThat(mappedTarget(trace, bootstrapBlock, hack, HackFragmentType.HACK_INSTRUCTION_BLOCK))
                .isEqualTo(bootstrap);
        for (Fragment instruction : startupVm.fragments()) {
            if (instruction.id().equals(bootstrapBlock)) {
                continue;
            }
            assertContains(trace, bootstrapBlock, instruction.id());
            assertThat(mappedTarget(trace, instruction.id(), hack, HackFragmentType.HACK_INSTRUCTION_BLOCK))
                    .isNotEqualTo(bootstrap);
        }
        List<Representation> libraries = trace.representations().stream()
                .filter(rep -> rep.id().value().startsWith("VM_OS_"))
                .toList();
        assertThat(libraries).isNotEmpty();
        for (Representation library : libraries) {
            for (Fragment instruction : library.fragments()) {
                assertThat(trace.relations())
                        .noneMatch(relation -> relation.targets().contains(instruction.id()));
                assertThat(mappedTarget(trace, instruction.id(), hack, HackFragmentType.HACK_INSTRUCTION_BLOCK))
                        .isNotNull();
            }
        }
    }

    /** Compiles the source documents and returns the trace after checking all representations and relations. */
    private CompilationTrace compile(List<SourceDocument> sources) {
        CompilationOutcome outcome = service.compile(sources);
        assertThat(outcome).isInstanceOf(CompilationOutcome.Success.class);
        return ((CompilationOutcome.Success) outcome).trace();
    }

    /** Finds a JACK fragment by its type and expected source text, without depending on its generated ID. */
    private FragmentId findSource(Representation jack, JackFragmentType type, String text) {
        return jack.fragments().stream()
                .filter(fragment -> fragment.type() == type)
                .map(Fragment::id)
                .filter(fragmentId -> selectedText(jack, fragmentId).equals(text))
                .findFirst()
                .orElseThrow();
    }

    /** Follows exactly one direct mapping of the requested target type. */
    private FragmentId mappedTarget(
            CompilationTrace trace, FragmentId source, Representation target, FragmentType type) {
        List<FragmentId> targets = trace.relations().stream()
                .filter(relation -> relation.type() == RelationType.MAPS_TO
                        && relation.sources().contains(source))
                .flatMap(relation -> relation.targets().stream())
                .filter(targetId -> target.fragments().stream()
                        .anyMatch(fragment -> fragment.id().equals(targetId) && fragment.type() == type))
                .toList();
        assertThat(targets).hasSize(1);
        return targets.getFirst();
    }

    /** Returns the text of a fragment with one range, including the character at the end offset. */
    private String selectedText(Representation representation, FragmentId fragmentId) {
        TextContent content = (TextContent) representation.content();
        FragmentTextMapping mapping = content.fragmentMappings().stream()
                .filter(candidate -> candidate.fragmentId().equals(fragmentId))
                .findFirst()
                .orElseThrow();
        assertThat(mapping.ranges()).hasSize(1);
        TextRange range = mapping.ranges().getFirst();
        return content.text().substring(range.startOffset(), range.endOffset() + 1);
    }

    /** Checks that CONTAINS directly connects the expected parent and child, without other nodes between them. */
    private void assertContains(CompilationTrace trace, FragmentId parent, FragmentId child) {
        List<Relation> matches = trace.relations().stream()
                .filter(relation -> relation.type() == RelationType.CONTAINS
                        && relation.sources().contains(parent)
                        && relation.targets().contains(child))
                .toList();
        assertThat(matches).hasSize(1);
    }
}
