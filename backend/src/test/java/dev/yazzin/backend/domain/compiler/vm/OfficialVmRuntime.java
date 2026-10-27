package dev.yazzin.backend.domain.compiler.vm;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.domain.model.compiler.vm.RenderedVmModule;
import dev.yazzin.backend.infrastructure.nand2tetris.Nand2TetrisToolsRuntime;
import dev.yazzin.backend.infrastructure.os.OsVmModuleLoader;
import java.io.File;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.TimeUnit;
import java.util.stream.Collectors;

/** Runs the VM emulator from the bundled tools directory or a configured override. */
final class OfficialVmRuntime {
    private static final int COMPLETION_ADDRESS = 8190;
    private static final int RETURN_VALUE_ADDRESS = 8191;
    private static final int OUTPUT_COUNT_ADDRESS = 8999;
    private static final int OUTPUT_START_ADDRESS = 9000;
    private static final int INSTRUCTION_BUDGET = 10_000_000;
    private static final Map<String, RenderedVmModule> BUNDLED_OS_MODULES = new OsVmModuleLoader()
            .loadModules().stream()
                    .collect(Collectors.toUnmodifiableMap(
                            module -> module.module().moduleName(), module -> module));

    /**
     * Executes one checked program with the configured OS and optional deterministic keyboard input.
     */
    VmRun run(
            Path directory,
            List<RenderedVmModule> modules,
            String entryPoint,
            List<Integer> arguments,
            Map<Integer, Integer> initialMemory,
            List<Integer> observedAddresses,
            List<Integer> integerInput,
            List<Integer> keyInput)
            throws IOException, InterruptedException {
        Path tools = toolsDirectory();
        writeModules(directory, modules, tools, entryPoint, arguments, integerInput, keyInput);
        return execute(directory, tools, initialMemory, observedAddresses);
    }

    /** Runs the supplied complete program with its real Sys.init and no added OS modules. */
    VmRun runProgram(Path directory, List<RenderedVmModule> modules, List<Integer> observedAddresses)
            throws IOException, InterruptedException {
        for (RenderedVmModule module : modules) {
            Files.writeString(directory.resolve(module.module().moduleName() + ".vm"), module.text());
        }
        return execute(directory, toolsDirectory(), Map.of(), observedAddresses);
    }

    /** Uses the configured VM emulator for both external and bundled OS tests. */
    private Path toolsDirectory() {
        return Nand2TetrisToolsRuntime.toolsDirectory();
    }

    /** Runs a bounded script and reads the completion marker and independent RAM expectations. */
    private VmRun execute(
            Path directory, Path tools, Map<Integer, Integer> initialMemory, List<Integer> observedAddresses)
            throws IOException, InterruptedException {
        Path script = writeScript(directory, initialMemory, observedAddresses);
        Path log = directory.resolve("emulator.log");
        String executable =
                Path.of(System.getProperty("java.home"), "bin", "java").toString();
        Process process = new ProcessBuilder(
                        executable,
                        "-Djava.awt.headless=true",
                        "-cp",
                        emulatorClasspath(tools),
                        "VMEmulatorMain",
                        script.toAbsolutePath().toString())
                .directory(tools.toFile())
                .redirectErrorStream(true)
                .redirectOutput(log.toFile())
                .start();
        boolean finished = process.waitFor(45, TimeUnit.SECONDS);
        if (!finished) process.destroyForcibly();
        String output = Files.readString(log);
        assertThat(finished).as("VM emulator timed out: %s", output).isTrue();
        assertThat(process.exitValue()).as(output).isZero();
        Path result = directory.resolve("result.out");
        assertThat(result).as(output).exists();
        List<String> rows = Files.readAllLines(result).stream()
                .filter(line -> line.startsWith("|"))
                .toList();
        assertThat(rows).as(output).hasSizeGreaterThanOrEqualTo(2);
        List<Integer> values = Arrays.stream(rows.getLast().split("\\|"))
                .map(String::trim)
                .filter(value -> !value.isEmpty())
                .map(Integer::parseInt)
                .toList();
        assertThat(values.getFirst())
                .as("Program did not return within the instruction budget: %s", output)
                .isEqualTo(1);
        return new VmRun(values.get(1), values.subList(2, values.size()));
    }

    /** Keeps project modules separate and supplies the configured OS for missing class modules. */
    private void writeModules(
            Path directory,
            List<RenderedVmModule> modules,
            Path tools,
            String entryPoint,
            List<Integer> arguments,
            List<Integer> integerInput,
            List<Integer> keyInput)
            throws IOException {
        Set<String> suppliedClasses =
                modules.stream().map(module -> module.module().moduleName()).collect(Collectors.toSet());
        for (RenderedVmModule module : modules) {
            Files.writeString(directory.resolve(module.module().moduleName() + ".vm"), module.text());
        }
        for (String osClass : List.of("Array", "Keyboard", "Math", "Memory", "Output", "Screen", "String", "Sys")) {
            if (suppliedClasses.contains(osClass)) continue;
            String code = BUNDLED_OS_MODULES.get(osClass).text();
            code = configureOsClass(osClass, code, entryPoint, arguments, integerInput, keyInput);
            String testHeader = "// OS VM source from the application resources.\n"
                    + "// Test adaptations apply only to this temporary copy.\n";
            Files.writeString(directory.resolve(osClass + ".vm"), testHeader + code);
        }
    }

    /** Retains real OS algorithms while replacing bootstrap and supplying observable test I/O. */
    private String configureOsClass(
            String osClass,
            String code,
            String entryPoint,
            List<Integer> arguments,
            List<Integer> integerInput,
            List<Integer> keyInput) {
        return switch (osClass) {
            case "Sys" -> bootstrap(entryPoint, arguments) + code.substring(code.indexOf("function Sys.halt "));
            case "Output" ->
                code.replace("function Output.printInt ", "function Output.originalPrintInt ") + "\n" + outputCapture();
            case "Keyboard" -> configureKeyboard(code, integerInput, keyInput);
            default -> code;
        };
    }

    /** Initializes the actual OS and records a completed call without depending on a GUI halt. */
    private String bootstrap(String entryPoint, List<Integer> arguments) {
        StringBuilder code = new StringBuilder("function Sys.init 0\n");
        for (String osClass : List.of("Memory", "Math", "Screen", "Output", "Keyboard")) {
            code.append("call ").append(osClass).append(".init 0\npop temp 0\n");
        }
        code.append("push constant ").append(RETURN_VALUE_ADDRESS).append('\n');
        for (int argument : arguments) {
            code.append("push constant ").append(argument).append('\n');
        }
        code.append("call ")
                .append(entryPoint)
                .append(' ')
                .append(arguments.size())
                .append('\n');
        code.append("call Memory.poke 2\npop temp 0\n");
        code.append("push constant ").append(COMPLETION_ADDRESS).append("\npush constant 1\n");
        code.append("call Memory.poke 2\npop temp 0\nlabel DONE\ngoto DONE\n");
        return code.toString();
    }

    /** Records printInt arguments before forwarding them to the real OS output implementation. */
    private String outputCapture() {
        return """
        function Output.printInt 0
        push constant %d
        push constant %d
        call Memory.peek 1
        add
        push argument 0
        call Memory.poke 2
        pop temp 0
        push constant %d
        push constant %d
        call Memory.peek 1
        push constant 1
        add
        call Memory.poke 2
        pop temp 0
        push argument 0
        call Output.originalPrintInt 1
        return
        """.formatted(OUTPUT_START_ADDRESS, OUTPUT_COUNT_ADDRESS, OUTPUT_COUNT_ADDRESS, OUTPUT_COUNT_ADDRESS);
    }

    /** Provides deterministic user input while keeping the other keyboard functions unchanged. */
    private String configureKeyboard(String code, List<Integer> integerInput, List<Integer> keyInput) {
        if (!integerInput.isEmpty()) {
            code = code.replace("function Keyboard.readInt ", "function Keyboard.originalReadInt ");
            code += "\n" + inputFunction("Keyboard.readInt", 8980, integerInput);
        }
        if (!keyInput.isEmpty()) {
            code = code.replace("function Keyboard.keyPressed ", "function Keyboard.originalKeyPressed ");
            code += "\n" + inputFunction("Keyboard.keyPressed", 8981, keyInput);
        }
        return code;
    }

    /** Returns scripted input values once each and zero after the sequence is exhausted. */
    private String inputFunction(String name, int counterAddress, List<Integer> input) {
        StringBuilder code = new StringBuilder("function " + name + " 0\n");
        for (int index = 0; index < input.size(); index++) {
            code.append("push constant ").append(counterAddress).append("\ncall Memory.peek 1\n");
            code.append("push constant ")
                    .append(index)
                    .append("\neq\nif-goto INPUT_")
                    .append(index)
                    .append('\n');
        }
        code.append("push constant 0\nreturn\n");
        for (int index = 0; index < input.size(); index++) {
            code.append("label INPUT_")
                    .append(index)
                    .append("\npush constant ")
                    .append(counterAddress)
                    .append('\n');
            code.append("push constant ").append(index + 1).append("\ncall Memory.poke 2\npop temp 0\n");
            code.append("push constant ").append(input.get(index)).append("\nreturn\n");
        }
        return code.toString();
    }

    /** Bounds emulator execution and observes independent RAM results after the generated call. */
    private Path writeScript(Path directory, Map<Integer, Integer> initialMemory, List<Integer> observedAddresses)
            throws IOException {
        StringBuilder script = new StringBuilder("load;\noutput-file result.out;\noutput-list ");
        List<Integer> addresses = new ArrayList<>(List.of(COMPLETION_ADDRESS, RETURN_VALUE_ADDRESS));
        addresses.addAll(observedAddresses);
        for (int address : addresses) {
            script.append("RAM[").append(address).append("]%D1.7.1 ");
        }
        script.append(";\n");
        initialMemory.forEach((address, value) -> script.append("set RAM[")
                .append(address)
                .append("] ")
                .append(value)
                .append(";\n"));
        script.append("repeat ").append(INSTRUCTION_BUDGET).append(" { vmstep; }\noutput;\n");
        Path file = directory.resolve("run.tst");
        Files.writeString(file, script, StandardCharsets.UTF_8);
        return file;
    }

    /** Builds a classpath for the installed desktop tools. */
    private String emulatorClasspath(Path tools) {
        List<Path> entries = new ArrayList<>(List.of(tools.resolve("bin/classes")));
        for (String library : List.of("Hack", "HackGUI", "Simulators", "SimulatorsGUI", "Compilers")) {
            entries.add(tools.resolve("bin/lib").resolve(library + ".jar"));
        }
        return entries.stream().map(Path::toString).collect(Collectors.joining(File.pathSeparator));
    }

    record VmRun(int returnValue, List<Integer> observedMemory) {}
}
