package dev.yazzin.backend.nand2tetris.application.service;

import static dev.yazzin.backend.nand2tetris.infrastructure.mapping.LocalVmHackMappingAssumptions.assumeLocalMappingsAvailable;
import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.model.fragment.AstFragmentType;
import dev.yazzin.backend.nand2tetris.domain.model.fragment.BinaryFragmentType;
import dev.yazzin.backend.nand2tetris.domain.model.fragment.HackFragmentType;
import dev.yazzin.backend.nand2tetris.domain.model.fragment.JackFragmentType;
import dev.yazzin.backend.nand2tetris.domain.model.fragment.VmFragmentType;
import dev.yazzin.backend.nand2tetris.domain.model.hack.VmHackMapping;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule;
import dev.yazzin.backend.nand2tetris.infrastructure.mapping.ClasspathVmHackMappingSource;
import dev.yazzin.backend.shared.application.model.CompilationOutcome;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.shared.domain.model.trace.CompilationTrace;
import dev.yazzin.backend.shared.domain.model.trace.fragment.*;
import dev.yazzin.backend.shared.domain.model.trace.relation.Relation;
import dev.yazzin.backend.shared.domain.model.trace.relation.RelationType;
import dev.yazzin.backend.shared.domain.model.trace.representation.*;
import dev.yazzin.backend.shared.domain.model.trace.representation.content.*;
import dev.yazzin.backend.shared.domain.service.trace.CompilationTraceValidationService;
import dev.yazzin.backend.support.compiler.ConcurrentCompilations;
import dev.yazzin.backend.support.source.JackSourceTestFactory;
import dev.yazzin.backend.support.trace.TraceProjectionTestFactory;
import java.util.ArrayList;
import java.util.Collections;
import java.util.EnumSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

@DisplayName("Real compiler traces with per-file representations and exact fragment structure")
class CompilationTraceProjectionTest {
    private static final String REPEATED_OPERANDS_FILE = "RepeatedOperands.jack";

    private final ClasspathVmHackMappingSource mappingsSource = new ClasspathVmHackMappingSource();
    private final CompilationService service = TraceProjectionTestFactory.service();

    @Test
    @DisplayName("Jack fragments select source text after a supplementary character")
    void projectsSourceAfterSupplementaryCharacter() {
        assumeLocalMappingsAvailable();

        // Arrange
        SourceDocument source = JackSourceTestFactory.projection("source-offset", "UnicodeOffset.jack");
        assertThat(source.sourceCode()).startsWith("/*\uD801\uDC00*/");

        // Act
        CompilationTrace trace = successfulTrace(compile(List.of(source)));

        // Assert
        Representation jack = trace.representations().stream()
                .filter(representation -> representation.displayName().equals("Jack"))
                .findFirst()
                .orElseThrow();
        FragmentId returnFragment = findSource(jack, JackFragmentType.RETURN_STATEMENT, "return 7;");
        assertThat(selectedText(jack, returnFragment)).isEqualTo("return 7;");
    }

    @Test
    @DisplayName("AST labels use readable categories and preserve source names and strings")
    void projectsReadableAstLabels() {
        assumeLocalMappingsAvailable();

        // Arrange
        SourceDocument source = JackSourceTestFactory.projection("ast-labels", "UPPER.jack");

        // Act
        CompilationTrace trace = successfulTrace(compile(List.of(source)));

        // Assert
        List<Representation> astStates = trace.representations().stream()
                .filter(representation -> "AST".equals(representation.displayName())
                        || "Optimized AST".equals(representation.displayName()))
                .toList();
        assertThat(astStates).extracting(Representation::displayName).contains("AST", "Optimized AST");
        List<TreeNode> nodes =
                new ArrayList<>(List.of(((TreeContent) astStates.getFirst().content()).root()));
        for (int nodeIndex = 0; nodeIndex < nodes.size(); nodeIndex++) {
            nodes.addAll(nodes.get(nodeIndex).children());
        }
        assertThat(nodes)
                .extracting(TreeNode::label)
                .contains(
                        "Class UPPER",
                        "Static int TOTAL",
                        "Field int VALUE",
                        "Constructor UPPER.NEW",
                        "Method UPPER.RUN",
                        "Argument int ARG",
                        "Local int LOCAL",
                        "Function UPPER.MAIN",
                        "Operator Add",
                        "Operator Less than",
                        "Keyword True",
                        "String \"LOCAL METHOD\"");
        List<TreeNode> optimizedNodes =
                new ArrayList<>(List.of(((TreeContent) astStates.getLast().content()).root()));
        for (int nodeIndex = 0; nodeIndex < optimizedNodes.size(); nodeIndex++) {
            optimizedNodes.addAll(optimizedNodes.get(nodeIndex).children());
        }
        assertThat(optimizedNodes).extracting(TreeNode::label).contains("Method UPPER.RUN", "Local int LOCAL");
    }

    @Test
    @DisplayName("An unchanged class maps original AST fragments directly to VM")
    void projectsUnchangedFinalState() {
        assumeLocalMappingsAvailable();

        // Arrange
        SourceDocument source = JackSourceTestFactory.projection("unchanged-ast", "DivisionByZero.jack");

        // Act
        CompilationOutcome outcome = compile(List.of(source));

        // Assert
        CompilationTrace trace = successfulTrace(outcome);
        assertThat(trace.optimizationSteps()).isEmpty();
        assertThat(trace.representations().stream()
                        .filter(rep -> !"Hack".equals(rep.displayName())
                                && !"Binary".equals(rep.displayName())
                                && rep.sources().stream().anyMatch(sourceName -> sourceName.endsWith(".jack"))))
                .extracting(Representation::displayName)
                .containsExactly("Jack", "AST", "VM");
        Representation originalAst = trace.representations().get(1);
        Representation vm = trace.representations().get(2);

        List<FragmentId> literals = originalAst.fragments().stream()
                .filter(fragment -> fragment.type() == AstFragmentType.INTEGER_CONSTANT_NODE)
                .map(Fragment::id)
                .toList();
        assertThat(literals).hasSize(2);
        List<FragmentId> vmLiterals = literals.stream()
                .map(fragment -> mappedTarget(trace, fragment, vm, VmFragmentType.MEMORY_ACCESS_INSTRUCTION))
                .toList();
        assertThat(vmLiterals).doesNotHaveDuplicates();
        assertThat(vmLiterals)
                .allSatisfy(fragment -> assertThat(selectedText(vm, fragment)).isEqualTo("push constant 0"));
        assertThat(trace.relations()).noneMatch(relation -> relation.type() == RelationType.OPTIMIZED_TO);
    }

    @Test
    @DisplayName("Empty blocks and implicit receivers keep AST fragments without invented JACK text fragments")
    void projectsOnlyWrittenJackNodes() {
        assumeLocalMappingsAvailable();

        // Arrange
        SourceDocument source = JackSourceTestFactory.projection("written-nodes", "EmptyBranch.jack");

        // Act
        CompilationOutcome outcome = compile(List.of(source));

        // Assert
        CompilationTrace trace = successfulTrace(outcome);
        Representation optimizedAst = trace.representations().stream()
                .filter(rep -> "Optimized AST".equals(rep.displayName()))
                .toList()
                .getLast();
        Representation optimizedJack = trace.representations().stream()
                .filter(rep -> "Optimized Jack".equals(rep.displayName()))
                .toList()
                .getLast();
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
        assertThat(((TextContent) optimizedJack.content()).text()).contains("do run(true);");

        // The empty branch and implicit receiver have no written counterpart in this state.
        TreeNode method =
                ((TreeContent) optimizedAst.content()).root().children().getFirst();
        TreeNode body = method.children().getLast();
        TreeNode emptyBranch = body.children().getFirst().children().get(1);
        TreeNode call = body.children().get(1).children().getFirst();
        TreeNode receiver = call.children().getFirst();
        assertThat(emptyBranch.children()).isEmpty();
        assertThat(receiver.label()).isEqualTo("Keyword This");

        // Check both directions against every text fragment of the final state.
        Set<FragmentId> unwritten = Set.of(emptyBranch.fragmentId(), receiver.fragmentId());
        Set<FragmentId> written =
                optimizedJack.fragments().stream().map(Fragment::id).collect(Collectors.toSet());
        assertThat(trace.relations())
                .filteredOn(relation -> relation.type() == RelationType.MAPS_TO)
                .noneMatch(relation -> (!Collections.disjoint(relation.sources(), unwritten)
                                && !Collections.disjoint(relation.targets(), written))
                        || (!Collections.disjoint(relation.sources(), written)
                                && !Collections.disjoint(relation.targets(), unwritten)));
    }

    @Test
    @DisplayName("Nested expressions keep exact VM blocks and equal-range blocks keep their AST order")
    void projectsNestedExpressionBlocks() {
        assumeLocalMappingsAvailable();

        // Arrange
        SourceDocument source = JackSourceTestFactory.nestedExpressions();
        assertThat(source.sourceCode()).contains("\r\n");

        // Act
        CompilationOutcome outcome = compile(List.of(source));

        // Assert
        CompilationTrace trace = successfulTrace(outcome);
        Representation jack = trace.representations().get(0);
        Representation ast = trace.representations().get(1);
        Representation vm = trace.representations().stream()
                .filter(rep -> "VM".equals(rep.displayName())
                        && rep.sources().stream().anyMatch(sourceName -> sourceName.endsWith(".jack")))
                .findFirst()
                .orElseThrow();
        assertThat(trace.representations().subList(0, 3))
                .extracting(Representation::sources)
                .containsOnly(List.of("NestedExpressions.jack"));
        assertThat(((TextContent) jack.content()).text()).isEqualTo(source.sourceCode());
        assertThat(((TextContent) vm.content()).text())
                .isEqualTo(
                        "function Main.compute 0\npush constant 0\npush constant 0\ncall Math.divide 2\npush constant 1\nsub\nreturn");
        FragmentId inner = findSource(jack, JackFragmentType.BINARY_EXPRESSION, "0 / 0");
        FragmentId outer = findSource(jack, JackFragmentType.BINARY_EXPRESSION, "0 / 0 - 1");
        FragmentId innerAst = mappedTarget(trace, inner, ast, AstFragmentType.BINARY_EXPRESSION_NODE);
        FragmentId outerAst = mappedTarget(trace, outer, ast, AstFragmentType.BINARY_EXPRESSION_NODE);
        FragmentId innerVm = mappedTarget(trace, innerAst, vm, VmFragmentType.VM_INSTRUCTION_BLOCK);
        FragmentId outerVm = mappedTarget(trace, outerAst, vm, VmFragmentType.VM_INSTRUCTION_BLOCK);
        assertThat(selectedText(vm, innerVm)).isEqualTo("push constant 0\npush constant 0\ncall Math.divide 2");
        assertThat(selectedText(vm, outerVm))
                .isEqualTo("push constant 0\npush constant 0\ncall Math.divide 2\npush constant 1\nsub");
        assertContains(trace, outerAst, innerAst);
        assertContains(trace, outerVm, innerVm);
        FragmentId blockSource = findSource(jack, JackFragmentType.STATEMENT_BLOCK, "return 0 / 0 - 1;");
        FragmentId returnSource = findSource(jack, JackFragmentType.RETURN_STATEMENT, "return 0 / 0 - 1;");
        FragmentId blockAst = mappedTarget(trace, blockSource, ast, AstFragmentType.STATEMENT_BLOCK_NODE);
        FragmentId returnAst = mappedTarget(trace, returnSource, ast, AstFragmentType.RETURN_STATEMENT_NODE);
        FragmentId blockVm = mappedTarget(trace, blockAst, vm, VmFragmentType.VM_INSTRUCTION_BLOCK);
        FragmentId returnVm = mappedTarget(trace, returnAst, vm, VmFragmentType.VM_INSTRUCTION_BLOCK);
        assertThat(selectedText(vm, blockVm)).isEqualTo(selectedText(vm, returnVm));
        assertContains(trace, blockVm, returnVm);
        assertContains(trace, returnVm, outerVm);
    }

    @Test
    @DisplayName("Each 7 in the sum maps to its own AST child and VM push")
    void distinguishesOperandOccurrences() {
        assumeLocalMappingsAvailable();

        // Arrange
        List<SourceDocument> sources = JackSourceTestFactory.loadProgramSources(
                "trace-projection/repeated-operands", REPEATED_OPERANDS_FILE, "Main.jack");

        Set<OptimizationRule> noOptimizations = Set.of();

        // Act
        CompilationOutcome outcome = service.compile(sources, noOptimizations, mappingsSource.loadMappings());

        // Assert
        CompilationTrace trace = successfulTrace(outcome);
        TextContent jackText = (TextContent) repeatedOperandsContent(trace, "Jack");
        TreeContent ast = (TreeContent) repeatedOperandsContent(trace, "AST");
        TextContent vmText = (TextContent) repeatedOperandsContent(trace, "VM");

        // Identify the two occurrences independently in each representation.
        List<TreeNode> expressionChildren = returnedExpression(ast).children();
        assertThat(expressionChildren)
                .extracting(TreeNode::label)
                .containsExactly("Integer 7", "Operator Add", "Integer 7");
        FragmentId leftAstOperand = expressionChildren.getFirst().fragmentId();
        FragmentId rightAstOperand = expressionChildren.getLast().fragmentId();

        // Jack evaluates the left operand before the right operand.
        List<FragmentId> jackOperands = bothOccurrences(jackText, "7");
        List<FragmentId> vmPushes = bothOccurrences(vmText, "push constant 7");
        assertOnlyMapping(trace, jackOperands.getFirst(), leftAstOperand);
        assertOnlyMapping(trace, jackOperands.getLast(), rightAstOperand);
        assertOnlyMapping(trace, leftAstOperand, vmPushes.getFirst());
        assertOnlyMapping(trace, rightAstOperand, vmPushes.getLast());
    }

    @Test
    @DisplayName("An array write covers its address and store but excludes the assigned value")
    void separatesArrayTargetRanges() {
        // Arrange
        SourceDocument source = JackSourceTestFactory.projection("array-target", "ArrayElementWrite.jack");

        // Act
        CompilationTrace trace = successfulTrace(service.compile(List.of(source), Set.of(), List.of()));

        // Assert
        Representation jack = view(trace, "Jack", "ArrayElementWrite.jack");
        Representation ast = view(trace, "AST", "ArrayElementWrite.jack");
        Representation vm = view(trace, "VM", "ArrayElementWrite.jack");
        FragmentId target = findSource(jack, JackFragmentType.ASSIGNMENT_TARGET, "a[i]");
        TreeNode function = ((TreeContent) ast.content()).root().children().getFirst();
        TreeNode assignment = function.children().getLast().children().getFirst();
        TreeNode arrayTarget = assignment.children().getFirst();
        TreeNode value = assignment.children().getLast();
        assertThat(arrayTarget.label()).isEqualTo("Target a");
        assertThat(value.label()).isEqualTo("Integer 5");
        assertOnlyMapping(trace, target, arrayTarget.fragmentId());

        // Both inclusive ranges are determined from the VM text, independently of the mapping.
        TextContent vmText = (TextContent) vm.content();
        String address = "push argument 0\npush argument 1\nadd";
        String store = "pop temp 0\npop pointer 1\npush temp 0\npop that 0";
        assertThat(vmText.text()).contains(address + "\npush constant 5\n" + store);
        int start = vmText.text().indexOf(address);
        int storeStart = vmText.text().indexOf(store);
        List<TextRange> expectedRanges = List.of(
                new TextRange(start, start + address.length() - 1),
                new TextRange(storeStart, storeStart + store.length() - 1));
        assertThat(vmText.fragmentTextMappings())
                .filteredOn(mapping -> mapping.ranges().equals(expectedRanges))
                .singleElement()
                .satisfies(mapping -> {
                    assertThat(vm.fragments())
                            .contains(new Fragment(mapping.fragmentId(), VmFragmentType.VM_INSTRUCTION_BLOCK));
                    assertOnlyMapping(trace, arrayTarget.fragmentId(), mapping.fragmentId());
                });
        FragmentId push = fragmentAt(vmText, vmText.text().indexOf("push constant 5"), "push constant 5");
        assertOnlyMapping(trace, value.fragmentId(), push);
    }

    @Test
    @DisplayName("Shared Hack and binary representations list both source files")
    void assignsBothSourcesToSharedRepresentations() {
        assumeLocalMappingsAvailable();

        // Arrange
        List<SourceDocument> sources = JackSourceTestFactory.twoClassProgram();

        // Act
        CompilationTrace trace = successfulTrace(compile(sources));

        // Assert
        assertThat(trace.representations().stream()
                        .filter(representation -> "Hack".equals(representation.displayName())
                                || "Binary".equals(representation.displayName())))
                .hasSize(2)
                .allSatisfy(
                        representation -> assertThat(representation.sources()).contains("Main.jack", "Helper.jack"));
    }

    @ParameterizedTest
    @ValueSource(booleans = {false, true})
    @DisplayName("Two files retain their own texts, local offsets and original filenames in either order")
    void separatesFiles(boolean reversed) {
        assumeLocalMappingsAvailable();

        // Arrange
        List<SourceDocument> original = JackSourceTestFactory.twoClassProgram();
        List<SourceDocument> sources = reversed ? original.reversed() : original;

        // Act
        CompilationOutcome outcome = compile(sources);

        // Assert
        CompilationTrace trace = successfulTrace(outcome);
        assertThat(trace.representations().stream()
                        .filter(rep -> !"Hack".equals(rep.displayName())
                                && !"Binary".equals(rep.displayName())
                                && rep.sources().stream().anyMatch(sourceName -> sourceName.endsWith(".jack"))))
                .hasSize(8);
        for (int sourceIndex = 0; sourceIndex < sources.size(); sourceIndex++) {
            SourceDocument source = sources.get(sourceIndex);
            List<Representation> fileRepresentations = trace.representations().stream()
                    .filter(rep -> !"Hack".equals(rep.displayName())
                            && !"Binary".equals(rep.displayName())
                            && rep.sources().equals(List.of(source.sourceFileName())))
                    .toList();
            if (source.sourceFileName().equals("Helper.jack")) {
                assertThat(fileRepresentations)
                        .extracting(Representation::displayName)
                        .containsExactly("Jack", "AST", "Optimized AST", "Optimized Jack", "VM");
            } else {
                assertThat(fileRepresentations)
                        .extracting(Representation::displayName)
                        .containsExactly("Jack", "AST", "VM");
            }
            assertThat(fileRepresentations)
                    .extracting(Representation::sources)
                    .containsOnly(List.of(source.sourceFileName()));
            TextContent jackText = (TextContent) fileRepresentations.getFirst().content();
            assertThat(jackText.text()).isEqualTo(source.sourceCode());
            assertThat(jackText.fragmentTextMappings()
                            .getFirst()
                            .ranges()
                            .getFirst()
                            .startOffset())
                    .isZero();
            assertThat(((TreeContent) fileRepresentations.get(1).content())
                            .root()
                            .label())
                    .startsWith("Class ");
        }
    }

    @Test
    @DisplayName("A class without functions still exports its JACK and AST plus an empty VM module")
    void projectsEmptyClass() {
        assumeLocalMappingsAvailable();

        // Arrange
        SourceDocument source = JackSourceTestFactory.projection("empty-class", "Storage.jack");

        // Act
        CompilationOutcome outcome = compile(List.of(source));

        // Assert
        CompilationTrace trace = successfulTrace(outcome);
        Representation vm = trace.representations().stream()
                .filter(rep -> "VM".equals(rep.displayName())
                        && rep.sources().stream().anyMatch(sourceName -> sourceName.endsWith(".jack")))
                .findFirst()
                .orElseThrow();
        assertThat(vm.fragments()).isEmpty();
        assertThat(vm.content()).isEqualTo(new TextContent("", List.of(), List.of(), Optional.of("vm")));
        assertThat(trace.representations().get(1).fragments()).hasSize(3);
    }

    @ParameterizedTest
    @CsvSource({"Seven, Main.jack", "ConvertToBin, Main.jack"})
    @DisplayName("Official programs that fit Hack ROM produce a complete validated binary trace")
    void projectsOfficialPrograms(String program, String fileNames) {
        assumeLocalMappingsAvailable();

        // Arrange
        List<SourceDocument> sources = JackSourceTestFactory.officialProgram(program, fileNames.split(" "));

        // Act
        CompilationOutcome outcome = compile(sources);

        // Assert
        CompilationTrace trace = successfulTrace(outcome);
        assertThat(trace.representations().stream()
                        .filter(rep -> !"Hack".equals(rep.displayName())
                                && !"Binary".equals(rep.displayName())
                                && rep.sources().stream().anyMatch(sourceName -> sourceName.endsWith(".jack"))))
                .hasSizeGreaterThanOrEqualTo(sources.size() * 3);
        assertThat(trace.representations().getLast().displayName()).isEqualTo("Binary");
        assertThat(trace.relations()).isNotEmpty();
    }

    @ParameterizedTest
    @CsvSource({
        "Average, Main.jack",
        "ComplexArrays, Main.jack",
        "Square, Main.jack Square.jack SquareGame.jack",
        "Pong, Main.jack Ball.jack Bat.jack PongGame.jack"
    })
    @DisplayName("Oversized official programs return a validated trace through Hack with a warning")
    void returnsProgramsBeyondRom(String program, String fileNames) {
        assumeLocalMappingsAvailable();

        // Arrange
        List<SourceDocument> sources = JackSourceTestFactory.officialProgram(program, fileNames.split(" "));

        // Act
        CompilationOutcome.Success outcome = (CompilationOutcome.Success)
                service.compile(sources, EnumSet.allOf(OptimizationRule.class), mappingsSource.loadMappings());

        // Assert
        assertThat(outcome.warnings())
                .singleElement()
                .satisfies(warning -> assertThat(warning.code()).isEqualTo("HACK_ROM_LIMIT_EXCEEDED"));
        assertThat(outcome.trace().representations().getLast().displayName()).isEqualTo("Hack");
        assertThat(outcome.trace().representations())
                .noneMatch(representation -> "Binary".equals(representation.displayName()));
    }

    @Test
    @DisplayName("A label after the last ROM word returns a trace through Hack with a warning")
    void returnsTraceForUnaddressableLabel() {
        assumeLocalMappingsAvailable();

        // Arrange
        SourceDocument source = JackSourceTestFactory.projection("rom-limit", "RomBoundary.jack");
        List<VmHackMapping> customMappings = mappingsSource.withLabelBeyondRom();

        // Act
        CompilationOutcome.Success outcome =
                (CompilationOutcome.Success) service.compile(List.of(source), Set.of(), customMappings);

        // Assert
        CompilationTrace trace = outcome.trace();
        Representation hack = trace.representations().getLast();
        String hackText = ((TextContent) hack.content()).text();
        assertThat(hack.displayName()).isEqualTo("Hack");
        assertThat(hackText.lines().filter(line -> !line.startsWith("(")).count())
                .isEqualTo(32768);
        assertThat(hackText).endsWith("(END_0)");
        assertThat(trace.representations()).noneMatch(representation -> "Binary".equals(representation.displayName()));
        assertThat(outcome.warnings()).singleElement().satisfies(warning -> {
            assertThat(warning.code()).isEqualTo("HACK_ROM_LIMIT_EXCEEDED");
            assertThat(warning.message()).contains("label", "32767");
        });
    }

    @Test
    @DisplayName("Focused language fixtures cover every AST form in trace projection")
    void projectsFocusedPrograms() {
        assumeLocalMappingsAvailable();

        // Arrange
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

        // Act
        CompilationOutcome outcome = compile(sources);

        // Assert
        CompilationTrace trace = successfulTrace(outcome);
        assertThat(trace.representations().stream()
                        .filter(rep -> !"Hack".equals(rep.displayName())
                                && !"Binary".equals(rep.displayName())
                                && rep.sources().stream().anyMatch(sourceName -> sourceName.endsWith(".jack"))))
                .hasSizeGreaterThanOrEqualTo(sources.size() * 3);
        assertThat(trace.representations().getLast().displayName()).isEqualTo("Binary");
    }

    @Test
    @DisplayName("Repeated and concurrent calls on one service produce independent identical traces")
    void isolatesRuns() throws Exception {
        assumeLocalMappingsAvailable();

        // Arrange
        List<SourceDocument> sources = JackSourceTestFactory.twoClassProgram();
        CompilationOutcome expectedOutcome = compile(sources);

        // Act
        List<CompilationOutcome> outcomes = ConcurrentCompilations.repeat(4, () -> compile(sources));

        // Assert
        CompilationTrace expected = successfulTrace(expectedOutcome);
        List<CompilationTrace> traces =
                outcomes.stream().map(this::successfulTrace).toList();
        assertThat(traces)
                .allSatisfy(trace -> assertThat(trace).isEqualTo(expected).isNotSameAs(expected));
    }

    @Test
    @DisplayName("A Jack literal maps through its VM and Hack block to the exact word and address bits")
    void projectsSuppliedMappingRanges() {
        assumeLocalMappingsAvailable();

        // Arrange
        SourceDocument source = JackSourceTestFactory.projection("literal", "LiteralReturn.jack");
        List<VmHackMapping> mappings = mappingsSource.withLiteralExpansion();

        // Act
        CompilationTrace trace =
                successfulTrace(service.compile(List.of(source), EnumSet.allOf(OptimizationRule.class), mappings));

        // Assert
        assertLiteralProvenance(trace, "LiteralReturn");
    }

    @ParameterizedTest
    @ValueSource(booleans = {false, true})
    @DisplayName("Equal literals in two files keep their own VM, Hack and binary fragments in either file order")
    void separatesIdenticalLiteralsAcrossFiles(boolean reversed) {
        assumeLocalMappingsAvailable();

        // Arrange
        List<SourceDocument> original = JackSourceTestFactory.loadProgramSources(
                "trace-projection/identical-literals", "FirstLiteral.jack", "SecondLiteral.jack");
        List<SourceDocument> sources = reversed ? original.reversed() : original;
        List<VmHackMapping> mappings = mappingsSource.withLiteralExpansion();

        // Act
        CompilationTrace trace = successfulTrace(service.compile(sources, Set.of(), mappings));

        // Assert
        new CompilationTraceValidationService().validate(trace);
        assertLiteralProvenance(trace, "FirstLiteral");
        assertLiteralProvenance(trace, "SecondLiteral");
    }

    /** Checks each immediate pair against the named function's text and AST, independently of graph reachability. */
    private void assertLiteralProvenance(CompilationTrace trace, String className) {
        String file = className + ".jack";
        Representation jack = view(trace, "Jack", file);
        Representation ast = view(trace, "AST", file);
        Representation vm = view(trace, "VM", file);
        Representation hack = view(trace, "Hack", file);
        Representation binary = view(trace, "Binary", file);

        // File-local occurrences of the literal and the corresponding push.
        assertThat(((TextContent) jack.content()).text()).startsWith("class " + className + " ");
        TreeContent tree = (TreeContent) ast.content();
        assertThat(tree.root().label()).isEqualTo("Class " + className);
        TreeNode literal = returnedExpression(tree);
        assertThat(literal.label()).isEqualTo("Integer 7");
        assertThat(ast.fragments()).contains(new Fragment(literal.fragmentId(), AstFragmentType.INTEGER_CONSTANT_NODE));
        FragmentId source = findSource(jack, JackFragmentType.INTEGER_CONSTANT, "7");
        TextContent vmText = (TextContent) vm.content();
        assertThat(vmText.text()).startsWith("function " + className + ".value 0\npush constant 7\n");
        FragmentId push = fragmentAt(vmText, vmText.text().indexOf("push constant 7"), "push constant 7");
        assertOnlyMapping(trace, source, literal.fragmentId());
        assertThat(vm.fragments()).contains(new Fragment(push, VmFragmentType.MEMORY_ACCESS_INSTRUCTION));
        assertOnlyMapping(trace, literal.fragmentId(), push);

        // Locate the expansion after this function's label in the shared assembly.
        TextContent assembly = (TextContent) hack.content();
        String expansion = "@7\nD=A\n@SP\nM=M+1\nA=M-1\nM=D";
        int functionStart = assembly.text().indexOf("(" + className + ".value)");
        assertThat(functionStart).isNotNegative();
        int start = assembly.text().indexOf(expansion, functionStart);
        assertThat(start).isGreaterThan(functionStart);
        FragmentId block = fragmentAt(assembly, start, expansion);
        assertThat(hack.fragments()).contains(new Fragment(block, HackFragmentType.HACK_INSTRUCTION_BLOCK));
        assertOnlyMapping(trace, push, block);
        assertPushInstructions(trace, assembly, block, start, expansion);

        assertAddressWord(trace, hack, binary, start);
    }

    /** Counts instructions before @7 to locate the expected word without using Hack-to-binary relations. */
    private void assertAddressWord(CompilationTrace trace, Representation hack, Representation binary, int start) {
        TextContent assembly = (TextContent) hack.content();
        long precedingWords = assembly.text()
                .substring(0, start)
                .lines()
                .filter(line -> !line.startsWith("("))
                .count();
        int wordStart = Math.toIntExact(17 * precedingWords); // 16 bits and one newline per preceding word
        TextContent machineCode = (TextContent) binary.content();
        FragmentId word = fragmentAt(machineCode, wordStart, "0000000000000111");
        FragmentId addressBits = fragmentAt(machineCode, wordStart + 1, "000000000000111");
        FragmentId instruction = fragmentAt(assembly, start, "@7");
        FragmentId address = fragmentAt(assembly, start + 1, "7");
        assertThat(hack.fragments())
                .contains(
                        new Fragment(instruction, HackFragmentType.A_INSTRUCTION),
                        new Fragment(address, HackFragmentType.HACK_ADDRESS_VALUE));
        assertThat(binary.fragments())
                .contains(
                        new Fragment(word, BinaryFragmentType.BINARY_INSTRUCTION),
                        new Fragment(addressBits, BinaryFragmentType.BINARY_ADDRESS_VALUE));
        assertContains(trace, instruction, address);
        assertContains(trace, word, addressBits);
        assertOnlyMapping(trace, instruction, word);
        assertOnlyMapping(trace, address, addressBits);
    }

    /** Checks every instruction in the constant push block. */
    private void assertPushInstructions(
            CompilationTrace trace, TextContent assembly, FragmentId block, int start, String expansion) {
        List<Set<FragmentId>> expected = new ArrayList<>();
        int offset = start;
        for (String line : expansion.lines().toList()) {
            expected.add(Set.of(fragmentAt(assembly, offset, line)));
            offset += line.length() + 1;
        }
        assertThat(trace.relations())
                .filteredOn(relation -> relation.type() == RelationType.CONTAINS
                        && relation.sources().contains(block))
                .extracting(Relation::targets)
                .containsExactlyInAnyOrderElementsOf(expected);
    }

    /** Selects a unique file-local or shared representation by its stage and source file. */
    private Representation view(CompilationTrace trace, String stage, String sourceFile) {
        List<Representation> views = trace.representations().stream()
                .filter(view ->
                        stage.equals(view.displayName()) && view.sources().contains(sourceFile))
                .toList();
        assertThat(views).as("%s for %s", stage, sourceFile).hasSize(1);
        return views.getFirst();
    }

    @Test
    @DisplayName("Startup code appears in the shared Hack and Binary output")
    void projectsStartupAsMachineCode() {
        assumeLocalMappingsAvailable();

        // Arrange
        SourceDocument source = JackSourceTestFactory.projection("startup", "BootstrapEntry.jack");

        // Act
        CompilationOutcome outcome = compile(List.of(source));

        // Assert
        CompilationTrace trace = successfulTrace(outcome);
        Representation projectVm = trace.representations().stream()
                .filter(rep -> rep.id().value().equals("VM_0"))
                .findFirst()
                .orElseThrow();
        assertThat(projectVm.sources()).contains("BootstrapEntry.jack");
        assertThat(((TextContent) projectVm.content()).text())
                .isEqualTo("function Main.main 0\npush constant 0\nreturn");
        Representation hack = trace.representations().stream()
                .filter(rep -> "Hack".equals(rep.displayName()))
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
        assertThat(content.text()).contains("(BOOTSTRAP_END_0)\n");
        assertThat(hack.sources()).containsExactly("BootstrapEntry.jack");
        assertThat(trace.representations())
                .extracting(representation -> representation.id().value())
                .containsExactly("JACK_0", "AST_0", "VM_0", "HACK", "BINARY");

        FragmentId stackAddress = hack.fragments().stream()
                .filter(fragment -> fragment.type() == HackFragmentType.A_INSTRUCTION)
                .findFirst()
                .orElseThrow()
                .id();
        assertContains(trace, bootstrap, stackAddress);
        Representation binary = trace.representations().getLast();
        assertThat(binary.sources()).containsExactly("BootstrapEntry.jack");
        FragmentId stackWord = mappedTarget(trace, stackAddress, binary, BinaryFragmentType.BINARY_INSTRUCTION);
        assertThat(selectedText(binary, stackWord)).isEqualTo("0000000100000000");
    }

    @Test
    @DisplayName("Bundled OS code appears in Hack and Binary in the submitted file tabs")
    void projectsBundledLibraryAsMachineCode() {
        assumeLocalMappingsAvailable();

        // Arrange
        List<SourceDocument> sources = JackSourceTestFactory.loadProgramSources(
                "trace-projection/library", "LibraryMultiplication.jack", "Other.jack");

        // Act
        CompilationTrace trace = successfulTrace(compile(sources));

        // Assert
        assertThat(trace.representations())
                .extracting(representation -> representation.id().value())
                .containsExactly("JACK_0", "AST_0", "VM_0", "JACK_1", "AST_1", "VM_1", "HACK", "BINARY");
        Representation hack = trace.representations().get(6);
        Representation binary = trace.representations().get(7);
        assertThat(hack.sources()).containsExactly("LibraryMultiplication.jack", "Other.jack");
        assertThat(binary.sources()).containsExactlyElementsOf(hack.sources());
        FragmentId libraryLabel = hack.fragments().stream()
                .filter(fragment -> fragment.type() == HackFragmentType.LABEL)
                .map(Fragment::id)
                .filter(id -> selectedText(hack, id).equals("(Math.multiply)"))
                .findFirst()
                .orElseThrow();
        FragmentId libraryAddress = mappedTarget(trace, libraryLabel, binary, BinaryFragmentType.BINARY_LINE_ADDRESS);
        TextContent binaryContent = (TextContent) binary.content();
        assertThat(binaryContent.lineNumberMappings())
                .filteredOn(mapping -> mapping.fragmentId().equals(libraryAddress))
                .singleElement()
                .satisfies(mapping -> assertThat(binaryContent
                                .text()
                                .lines()
                                .skip(mapping.lineNumber() - 1L)
                                .findFirst())
                        .hasValueSatisfying(word -> assertThat(word).matches("[01]{16}")));

        Set<FragmentId> exportedFragments = trace.representations().stream()
                .flatMap(representation -> representation.fragments().stream())
                .map(Fragment::id)
                .collect(Collectors.toSet());
        assertThat(trace.relations())
                .allSatisfy(
                        relation -> assertThat(Stream.concat(relation.sources().stream(), relation.targets().stream()))
                                .allMatch(exportedFragments::contains));
    }

    /** Compiles source documents through the application service and returns its success or diagnostic result. */
    private CompilationOutcome compile(List<SourceDocument> sources) {
        return service.compile(sources, EnumSet.allOf(OptimizationRule.class), mappingsSource.loadMappings());
    }

    /** Checks compilation success before inspecting the complete trace. */
    private CompilationTrace successfulTrace(CompilationOutcome outcome) {
        assertThat(outcome).isInstanceOf(CompilationOutcome.Success.class);
        return ((CompilationOutcome.Success) outcome).trace();
    }

    private RepresentationContent repeatedOperandsContent(CompilationTrace trace, String displayName) {
        return trace.representations().stream()
                .filter(representation -> representation.sources().equals(List.of(REPEATED_OPERANDS_FILE)))
                .filter(representation -> representation.displayName().equals(displayName))
                .findFirst()
                .orElseThrow()
                .content();
    }

    private TreeNode returnedExpression(TreeContent ast) {
        TreeNode function = ast.root().children().getFirst();
        TreeNode statements = function.children().getFirst();
        TreeNode returnStatement = statements.children().getFirst();
        return returnStatement.children().getFirst();
    }

    /** Resolves both occurrences in text order so equal labels cannot hide swapped mappings. */
    private List<FragmentId> bothOccurrences(TextContent content, String text) {
        int firstOffset = content.text().indexOf(text);
        int secondOffset = content.text().lastIndexOf(text);
        assertThat(firstOffset).as("First occurrence of %s", text).isNotNegative();
        assertThat(secondOffset).as("Second occurrence of %s", text).isGreaterThan(firstOffset);

        return List.of(fragmentAt(content, firstOffset, text), fragmentAt(content, secondOffset, text));
    }

    /** Matches the entire occurrence using the inclusive end offset of a trace range. */
    private FragmentId fragmentAt(TextContent content, int startOffset, String text) {
        assertThat(content.text().startsWith(text, startOffset))
                .as("Expected %s at offset %s", text, startOffset)
                .isTrue();
        TextRange expectedRange = new TextRange(startOffset, startOffset + text.length() - 1);
        List<FragmentTextMapping> matches = content.fragmentTextMappings().stream()
                .filter(mapping -> mapping.ranges().equals(List.of(expectedRange)))
                .toList();
        assertThat(matches).as("Fragments covering %s", expectedRange).hasSize(1);
        return matches.getFirst().fragmentId();
    }

    /** Requires an exclusive one-to-one mapping for the selected source and target occurrences. */
    private void assertOnlyMapping(CompilationTrace trace, FragmentId source, FragmentId target) {
        assertThat(trace.relations())
                .filteredOn(relation -> relation.type() == RelationType.MAPS_TO
                        && (relation.sources().contains(source)
                                || relation.targets().contains(target)
                                || (relation.sources().contains(target)
                                        && relation.targets().contains(source))))
                .as("Exclusive mapping from %s to %s", source, target)
                .singleElement()
                .satisfies(mapping -> {
                    assertThat(mapping.sources()).containsExactly(source);
                    assertThat(mapping.targets()).containsExactly(target);
                });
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
        FragmentTextMapping mapping = content.fragmentTextMappings().stream()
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
