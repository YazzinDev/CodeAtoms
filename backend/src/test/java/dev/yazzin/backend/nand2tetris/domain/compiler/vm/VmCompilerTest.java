package dev.yazzin.backend.nand2tetris.domain.compiler.vm;

import static dev.yazzin.backend.support.source.CompilerTextFixtures.expectedVmText;
import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.compiler.jack.JackCompiler;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.ast.JackAstBuilder;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.semantics.JackSemanticAnalyzer;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.syntax.JackSourceParser;
import dev.yazzin.backend.nand2tetris.domain.model.jack.JackAstCompilationResult;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.ClassNode;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmArithmeticCommand;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmInstruction;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmInstruction.*;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmModule;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmSegment;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import dev.yazzin.backend.nand2tetris.domain.service.vm.VmTextRenderingService;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.support.compiler.ConcurrentCompilations;
import dev.yazzin.backend.support.source.JackSourceTestFactory;
import java.util.List;
import java.util.stream.Stream;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.MethodSource;
import org.junit.jupiter.params.provider.ValueSource;

@DisplayName("Checked Jack AST to VM translation")
class VmCompilerTest {
    private final JackCompiler astCompiler =
            new JackCompiler(new JackSourceParser(), new JackSemanticAnalyzer(), new JackAstBuilder());
    private final VmCompiler moduleBuilder = new VmCompiler();
    private final VmTextRenderingService renderer = new VmTextRenderingService();

    @Test
    @DisplayName("The assignment x = 2 + 3 compiles to seven VM commands with addition preserved")
    void translatesReferenceProgram() {
        // Arrange
        SourceDocument source = new SourceDocument("Main.jack", JackSourceTestFactory.assignment());
        ClassNode classNode = checkedClasses(List.of(source)).getFirst();
        String expected = expectedVmText("/jack-programs/assignment/Main.expected.vm");

        // Act
        VmModule module = moduleBuilder
                .compile(List.of(classNode), CompilationObserver.NONE)
                .getFirst();

        String renderedVm = renderer.render(module);

        // Assert
        assertThat(module.moduleName()).isEqualTo("Main");
        assertThat(renderedVm).isEqualTo(expected);
    }

    @ParameterizedTest
    @ValueSource(booleans = {false, true})
    @DisplayName("Cross-class calls retain their module names and VM output in either input order")
    void translatesCrossClassCalls(boolean reverse) {
        // Arrange
        List<SourceDocument> sources = JackSourceTestFactory.twoClassProgram();
        List<ClassNode> classes = checkedClasses(reverse ? sources.reversed() : sources);
        List<String> expected = List.of(
                expectedVmText("/jack-programs/cross-class-call/Main.expected.vm"),
                expectedVmText("/jack-programs/cross-class-call/Helper.expected.vm"));

        // Act
        List<VmModule> modules = moduleBuilder.compile(classes, CompilationObserver.NONE);

        List<String> texts = modules.stream().map(renderer::render).toList();

        // Assert
        assertThat(texts).containsExactlyElementsOf(reverse ? expected.reversed() : expected);
        assertThat(modules)
                .extracting(VmModule::moduleName)
                .containsExactlyElementsOf(reverse ? List.of("Helper", "Main") : List.of("Main", "Helper"));
    }

    @ParameterizedTest
    @ValueSource(strings = {"Counter", "Flow"})
    @DisplayName("Object setup, storage, calls and nested control flow match independent VM fixtures")
    void translatesFullSubroutines(String className) {
        // Arrange
        SourceDocument source = JackSourceTestFactory.vmProgram(className + ".jack");
        ClassNode classNode = checkedClasses(List.of(source)).getFirst();
        String expected = expectedVmText("/jack-to-vm/" + className + ".expected.vm");

        // Act
        VmModule module = moduleBuilder
                .compile(List.of(classNode), CompilationObserver.NONE)
                .getFirst();

        String renderedVm = renderer.render(module);

        // Assert
        assertThat(renderedVm).isEqualTo(expected);
    }

    @ParameterizedTest
    @MethodSource("binaryOperators")
    @DisplayName("Binary operators evaluate both operands and lower to VM arithmetic or OS calls")
    void translatesBinaryOperators(String operator, VmInstruction expectedOperation) {
        // Arrange
        SourceDocument source = expressionSource("2 " + operator + " 3");
        ClassNode classNode = checkedClasses(List.of(source)).getFirst();

        // Act
        VmModule module = moduleBuilder
                .compile(List.of(classNode), CompilationObserver.NONE)
                .getFirst();

        // Assert
        assertThat(module.instructions())
                .containsExactly(
                        new Function("Main.compute", 0),
                        new Push(VmSegment.CONSTANT, 2),
                        new Push(VmSegment.CONSTANT, 3),
                        expectedOperation,
                        new Return());
    }

    @ParameterizedTest
    @CsvSource({"-, NEG", "~, NOT"})
    @DisplayName("Unary operators follow their operand without introducing extra stack values")
    void translatesUnaryOperators(String operator, VmArithmeticCommand expectedCommand) {
        // Arrange
        SourceDocument source = expressionSource(operator + "2");
        ClassNode classNode = checkedClasses(List.of(source)).getFirst();

        // Act
        VmModule module = moduleBuilder
                .compile(List.of(classNode), CompilationObserver.NONE)
                .getFirst();

        // Assert
        assertThat(module.instructions())
                .containsExactly(
                        new Function("Main.compute", 0),
                        new Push(VmSegment.CONSTANT, 2),
                        new Arithmetic(expectedCommand),
                        new Return());
    }

    @Test
    @DisplayName("String literals allocate through the OS and append characters in order")
    void translatesStrings() {
        // Arrange
        ClassNode classNode = checkedClasses(List.of(JackSourceTestFactory.vmProgram("Text.jack")))
                .getFirst();

        // Act
        VmModule module = moduleBuilder
                .compile(List.of(classNode), CompilationObserver.NONE)
                .getFirst();

        // Assert
        assertThat(module.instructions())
                .containsSubsequence(
                        new Function("Text.run", 1),
                        new Push(VmSegment.CONSTANT, 2),
                        new Call("String.new", 1),
                        new Push(VmSegment.CONSTANT, 65),
                        new Call("String.appendChar", 2),
                        new Push(VmSegment.CONSTANT, 90),
                        new Call("String.appendChar", 2),
                        new Pop(VmSegment.LOCAL, 0));
        assertThat(module.instructions())
                .containsSubsequence(
                        new Function("Text.empty", 1),
                        new Push(VmSegment.CONSTANT, 0),
                        new Call("String.new", 1),
                        new Pop(VmSegment.LOCAL, 0));
    }

    @Test
    @DisplayName("Array assignments restore their saved target address after evaluating the value")
    void preservesArrayWriteAddresses() {
        // Arrange
        ClassNode classNode = checkedClasses(List.of(JackSourceTestFactory.vmProgram("Arrays.jack")))
                .getFirst();

        // Act
        VmModule module = moduleBuilder
                .compile(List.of(classNode), CompilationObserver.NONE)
                .getFirst();

        // Assert
        assertThat(module.instructions())
                .containsSubsequence(
                        new Pop(VmSegment.TEMP, 0),
                        new Pop(VmSegment.POINTER, 1),
                        new Push(VmSegment.TEMP, 0),
                        new Pop(VmSegment.THAT, 0));
        assertThat(module.instructions()).contains(new Pop(VmSegment.STATIC, 0));
    }

    @Test
    @DisplayName("Constructors for classes without fields allocate one word for object identity")
    void allocatesFieldlessObjects() {
        // Arrange
        ClassNode classNode = checkedClasses(List.of(JackSourceTestFactory.vmProgram("Marker.jack")))
                .getFirst();

        // Act
        VmModule module = moduleBuilder
                .compile(List.of(classNode), CompilationObserver.NONE)
                .getFirst();

        // Assert
        assertThat(module.instructions())
                .startsWith(
                        new Function("Marker.new", 0),
                        new Push(VmSegment.CONSTANT, 1),
                        new Call("Memory.alloc", 1),
                        new Pop(VmSegment.POINTER, 0));
    }

    @Test
    @DisplayName("A class without subroutines produces an empty named module")
    void translatesEmptyClass() {
        // Arrange
        ClassNode classNode = checkedClasses(List.of(new SourceDocument("Empty.jack", "class Empty {}")))
                .getFirst();

        // Act
        VmModule module = moduleBuilder
                .compile(List.of(classNode), CompilationObserver.NONE)
                .getFirst();

        // Assert
        assertThat(module).isEqualTo(new VmModule("Empty", List.of()));
    }

    @Test
    @DisplayName("Repeated and concurrent generation keeps instructions and labels local to each program")
    void isolatesGenerationRuns() throws Exception {
        // Arrange
        ClassNode flow = checkedClasses(List.of(JackSourceTestFactory.vmProgram("Flow.jack")))
                .getFirst();
        ClassNode counter = checkedClasses(List.of(JackSourceTestFactory.vmProgram("Counter.jack")))
                .getFirst();
        String expectedFlow = expectedVmText("/jack-to-vm/Flow.expected.vm");
        String expectedCounter = expectedVmText("/jack-to-vm/Counter.expected.vm");

        // Act
        List<VmModule> results = ConcurrentCompilations.run(List.of(
                () -> moduleBuilder
                        .compile(List.of(flow), CompilationObserver.NONE)
                        .getFirst(),
                () -> moduleBuilder
                        .compile(List.of(counter), CompilationObserver.NONE)
                        .getFirst()));
        VmModule repeated =
                moduleBuilder.compile(List.of(flow), CompilationObserver.NONE).getFirst();

        List<String> renderedPrograms = results.stream().map(renderer::render).toList();

        // Assert
        assertThat(renderedPrograms).containsExactly(expectedFlow, expectedCounter);
        assertThat(repeated).isEqualTo(results.get(0));
    }

    @ParameterizedTest
    @CsvSource({
        "Seven, Main.jack",
        "ConvertToBin, Main.jack",
        "Average, Main.jack",
        "ComplexArrays, Main.jack",
        "Square, Main.jack Square.jack SquareGame.jack",
        "Pong, Main.jack Ball.jack Bat.jack PongGame.jack"
    })
    @DisplayName("Every official Project 11 class translates from its checked AST to a named VM module")
    void translatesOfficialPrograms(String program, String sourceFileNames) {
        // Arrange
        List<SourceDocument> sources = JackSourceTestFactory.officialProgram(program, sourceFileNames.split(" "));
        List<ClassNode> classes = checkedClasses(sources);

        // Act
        List<VmModule> modules = moduleBuilder.compile(classes, CompilationObserver.NONE);

        // Assert
        assertThat(modules)
                .extracting(VmModule::moduleName)
                .containsExactlyElementsOf(classes.stream().map(ClassNode::name).toList());
        assertThat(modules)
                .allSatisfy(module -> assertThat(module.instructions()).isNotEmpty());
    }

    /** Supplies checked class ASTs so module-builder tests exercise actual resolved symbols. */
    private List<ClassNode> checkedClasses(List<SourceDocument> sources) {
        JackAstCompilationResult result = astCompiler.compile(sources, CompilationObserver.NONE);
        assertThat(result).isInstanceOf(JackAstCompilationResult.Success.class);
        return ((JackAstCompilationResult.Success) result).classes();
    }

    /** Keeps operator cases focused on one expression in a valid function. */
    private SourceDocument expressionSource(String expression) {
        return new SourceDocument("Main.jack", "class Main { function int compute() { return " + expression + "; } }");
    }

    private static Stream<Arguments> binaryOperators() {
        return Stream.of(
                Arguments.of("+", new Arithmetic(VmArithmeticCommand.ADD)),
                Arguments.of("-", new Arithmetic(VmArithmeticCommand.SUB)),
                Arguments.of("*", new Call("Math.multiply", 2)),
                Arguments.of("/", new Call("Math.divide", 2)),
                Arguments.of("&", new Arithmetic(VmArithmeticCommand.AND)),
                Arguments.of("|", new Arithmetic(VmArithmeticCommand.OR)),
                Arguments.of("<", new Arithmetic(VmArithmeticCommand.LT)),
                Arguments.of(">", new Arithmetic(VmArithmeticCommand.GT)),
                Arguments.of("=", new Arithmetic(VmArithmeticCommand.EQ)));
    }
}
