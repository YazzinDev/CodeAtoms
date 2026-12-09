package dev.yazzin.backend.nand2tetris.domain.compiler.vm;

import static org.assertj.core.api.Assertions.assertThat;

import Hack.Compiler.JackCompiler;
import Hack.Utilities.HackFileFilter;
import dev.yazzin.backend.nand2tetris.domain.model.vm.RenderedVmModule;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmInstruction;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmModule;
import dev.yazzin.backend.nand2tetris.infrastructure.vm.VmInstructionParser;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.support.compiler.CompilerTestFactory;
import dev.yazzin.backend.support.runtime.VmExecutionResult;
import dev.yazzin.backend.support.runtime.VmProgramTestRunner;
import dev.yazzin.backend.support.source.JackSourceTestFactory;
import java.io.File;
import java.io.IOException;
import java.net.URISyntaxException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.TimeUnit;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import java.util.stream.Stream;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;

@Tag("jack-compiler-comparison")
@DisplayName("Project 11 output from the project compiler and the official JackCompiler")
class JackCompilerComparisonTest {
    private static final int PRINT_COUNT_ADDRESS = 8999;
    private static final int FIRST_PRINTED_VALUE_ADDRESS = 9000;
    private static final int SCREEN_START_ADDRESS = 16384;
    private static final int SCREEN_WORDS_PER_ROW = 32;

    private final VmInstructionParser vmInstructionParser = new VmInstructionParser();
    private final VmProgramTestRunner vmProgramTestRunner = new VmProgramTestRunner();

    @TempDir
    private Path directory;

    @ParameterizedTest(name = "{0}")
    @MethodSource("project11Programs")
    @DisplayName("Both compilers emit the same functions per module and produce the same observed results")
    void matchesOfficialCompiler(ProgramCase program) throws IOException, InterruptedException {
        // Arrange
        List<SourceDocument> sources = JackSourceTestFactory.officialProgram(
                program.name(), program.sourceFileNames().split(" "));
        Path referenceDirectory = Files.createDirectory(directory.resolve("official"));
        Path actualDirectory = Files.createDirectory(directory.resolve("project"));

        // Act
        List<RenderedVmModule> referenceModules = compileWithOfficialJackCompiler(referenceDirectory, sources);
        List<RenderedVmModule> actualModules =
                CompilerTestFactory.compileVm(sources).vmModules();
        VmExecutionResult referenceResult = runProgram(referenceDirectory, referenceModules, program);
        VmExecutionResult actualResult = runProgram(actualDirectory, actualModules, program);

        // Assert
        assertThat(functionNamesByModule(actualModules)).isEqualTo(functionNamesByModule(referenceModules));
        reportInstructionComparison(program.name(), referenceModules, actualModules);
        assertThat(actualResult.returnValue()).as("Main.main return value").isEqualTo(referenceResult.returnValue());
        assertThat(actualResult.observedRamValues())
                .as("RAM values at %s", program.observedRamAddresses())
                .containsExactlyElementsOf(referenceResult.observedRamValues());
    }

    private List<RenderedVmModule> compileWithOfficialJackCompiler(Path programDirectory, List<SourceDocument> sources)
            throws IOException, InterruptedException {
        for (SourceDocument source : sources) {
            Files.writeString(programDirectory.resolve(source.sourceFileName()), source.sourceCode());
        }

        String classpath = classLocation(JackCompiler.class) + File.pathSeparator + classLocation(HackFileFilter.class);
        Path compilerLog = programDirectory.resolve("jack-compiler.log");
        Process compiler = new ProcessBuilder(
                        Path.of(System.getProperty("java.home"), "bin", "java").toString(),
                        "-cp",
                        classpath,
                        JackCompiler.class.getName(),
                        programDirectory.toString())
                .redirectErrorStream(true)
                .redirectOutput(compilerLog.toFile())
                .start();
        try {
            assertThat(compiler.waitFor(30, TimeUnit.SECONDS))
                    .as("Official JackCompiler completed")
                    .isTrue();
            assertThat(compiler.exitValue())
                    .as("Official JackCompiler log: %s", Files.readString(compilerLog))
                    .isZero();
        } finally {
            if (compiler.isAlive()) {
                compiler.destroyForcibly();
            }
        }

        List<RenderedVmModule> modules = new ArrayList<>();
        try (Stream<Path> files = Files.list(programDirectory)) {
            for (Path vmFile : files.filter(
                            file -> file.getFileName().toString().endsWith(".vm"))
                    .toList()) {
                modules.add(readReferenceModule(vmFile));
            }
        }
        assertThat(modules).as("One reference module per Jack file").hasSameSizeAs(sources);
        return modules;
    }

    private Path classLocation(Class<?> type) throws IOException {
        try {
            return Path.of(
                    type.getProtectionDomain().getCodeSource().getLocation().toURI());
        } catch (URISyntaxException exception) {
            throw new IOException("Cannot locate " + type.getName(), exception);
        }
    }

    private RenderedVmModule readReferenceModule(Path vmFile) throws IOException {
        String moduleName = vmFile.getFileName().toString().replaceFirst("\\.vm$", "");
        String vmText = Files.readString(vmFile);
        return new RenderedVmModule(new VmModule(moduleName, parseInstructions(vmText)), vmText);
    }

    private List<VmInstruction> parseInstructions(String vmText) {
        return vmText.lines()
                .map(line -> line.split("//", 2)[0].strip())
                .filter(command -> !command.isEmpty())
                .map(vmInstructionParser::parseInstruction)
                .toList();
    }

    private VmExecutionResult runProgram(Path programDirectory, List<RenderedVmModule> modules, ProgramCase program)
            throws IOException, InterruptedException {
        return vmProgramTestRunner.runFunction(
                programDirectory,
                modules,
                "Main.main",
                List.of(),
                program.initialRamValues(),
                program.observedRamAddresses(),
                program.integerInputs(),
                program.keyInputs());
    }

    /** Reports exact command equality separately from the execution assertions. */
    private void reportInstructionComparison(
            String program, List<RenderedVmModule> referenceModules, List<RenderedVmModule> actualModules) {
        Map<String, List<VmInstruction>> expectedByName = referenceModules.stream()
                .map(RenderedVmModule::module)
                .collect(Collectors.toMap(VmModule::moduleName, VmModule::instructions));
        for (RenderedVmModule actual : actualModules) {
            String name = actual.module().moduleName();
            List<VmInstruction> expected = expectedByName.get(name);
            List<VmInstruction> instructions = parseInstructions(actual.text());
            int commonLength = Math.min(expected.size(), instructions.size());
            int index = 0;
            while (index < commonLength && expected.get(index).equals(instructions.get(index))) {
                index++;
            }

            String result = index == Math.max(expected.size(), instructions.size())
                    ? "identical"
                    : "first difference at command " + (index + 1);
            System.out.printf(
                    "%s/%s.vm: %s (official %d, project %d)%n",
                    program, name, result, expected.size(), instructions.size());
        }
    }

    private Map<String, List<String>> functionNamesByModule(List<RenderedVmModule> modules) {
        return modules.stream()
                .map(RenderedVmModule::module)
                .collect(Collectors.toMap(
                        VmModule::moduleName,
                        module -> module.instructions().stream()
                                .filter(VmInstruction.Function.class::isInstance)
                                .map(VmInstruction.Function.class::cast)
                                .map(VmInstruction.Function::functionName)
                                .sorted()
                                .toList()));
    }

    private static Stream<ProgramCase> project11Programs() {
        return Stream.of(
                new ProgramCase("Seven", "Main.jack", Map.of(), printAddresses(1), List.of(), List.of()),
                new ProgramCase("Average", "Main.jack", Map.of(), printAddresses(1), List.of(3, 2, 4, 6), List.of()),
                new ProgramCase("ComplexArrays", "Main.jack", Map.of(), printAddresses(5), List.of(), List.of()),
                new ProgramCase(
                        "ConvertToBin",
                        "Main.jack",
                        Map.of(8000, 42),
                        IntStream.rangeClosed(8001, 8016).boxed().toList(),
                        List.of(),
                        List.of()),
                new ProgramCase(
                        "Square",
                        "Main.jack Square.jack SquareGame.jack",
                        Map.of(),
                        screenAddresses(0, 15, 30),
                        List.of(),
                        List.of(132, 0, 0, 81, 0)),
                new ProgramCase(
                        "Pong",
                        "Main.jack Ball.jack Bat.jack PongGame.jack",
                        Map.of(),
                        screenAddresses(114, 118, 222, 229, 232, 238, 246, 250),
                        List.of(),
                        List.of(132, 0, 0, 140)));
    }

    private static List<Integer> printAddresses(int outputCount) {
        return IntStream.concat(
                        IntStream.of(PRINT_COUNT_ADDRESS),
                        IntStream.range(FIRST_PRINTED_VALUE_ADDRESS, FIRST_PRINTED_VALUE_ADDRESS + outputCount))
                .boxed()
                .toList();
    }

    /** Samples whole rows covering the square, ball, bat, dividing line and game text. */
    private static List<Integer> screenAddresses(int... rows) {
        return IntStream.of(rows)
                .flatMap(row -> {
                    int rowStart = SCREEN_START_ADDRESS + row * SCREEN_WORDS_PER_ROW;
                    return IntStream.range(rowStart, rowStart + SCREEN_WORDS_PER_ROW);
                })
                .boxed()
                .toList();
    }

    private record ProgramCase(
            String name,
            String sourceFileNames,
            Map<Integer, Integer> initialRamValues,
            List<Integer> observedRamAddresses,
            List<Integer> integerInputs,
            List<Integer> keyInputs) {
        @Override
        public String toString() {
            return name;
        }
    }
}
