package dev.yazzin.backend.nand2tetris.infrastructure.os;

import dev.yazzin.backend.nand2tetris.domain.model.vm.*;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/** Loads the bundled OS without exposing resource access to Domain. */
public final class OsVmModuleLoader {
    /** Loads all eight classes in a fixed order. A missing or invalid resource stops startup. */
    public List<RenderedVmModule> loadModules() {
        List<RenderedVmModule> modules = new ArrayList<>();
        for (String name : List.of("Array", "Keyboard", "Math", "Memory", "Output", "Screen", "String", "Sys")) {
            modules.add(loadModule(name));
        }
        return List.copyOf(modules);
    }

    /** Keeps the module name, typed instructions and stored text together. */
    private RenderedVmModule loadModule(String name) {
        String resource = "/os/" + name + ".vm";
        try (InputStream input = getClass().getResourceAsStream(resource)) {
            if (input == null) throw new IllegalStateException("Missing OS resource: " + resource);
            String text = new String(input.readAllBytes(), StandardCharsets.UTF_8);
            List<VmInstruction> instructions = new ArrayList<>();
            for (String line : text.lines().toList()) {
                String command = line.split("//", 2)[0].strip();
                if (command.isEmpty()) continue;
                instructions.add(parseInstruction(command));
            }
            VmModule module = new VmModule(name, instructions);
            return new RenderedVmModule(module, text);
        } catch (IOException | IllegalArgumentException exception) {
            throw new IllegalStateException("Cannot load OS resource: " + resource, exception);
        }
    }

    /** Reads the fixed OS files into the existing VM instruction model. */
    private VmInstruction parseInstruction(String command) {
        String[] parts = command.split("\\s+");
        int expectedParts = switch (parts[0]) {
            case "push", "pop", "function", "call" -> 3;
            case "label", "goto", "if-goto" -> 2;
            default -> 1;
        };
        if (parts.length != expectedParts) throw new IllegalArgumentException("Invalid VM command: " + command);
        return switch (parts[0]) {
            case "push" ->
                new VmInstruction.Push(
                        VmSegment.valueOf(parts[1].toUpperCase(Locale.ROOT)), Integer.parseInt(parts[2]));
            case "pop" ->
                new VmInstruction.Pop(VmSegment.valueOf(parts[1].toUpperCase(Locale.ROOT)), Integer.parseInt(parts[2]));
            case "label" -> new VmInstruction.Label(parts[1]);
            case "goto" -> new VmInstruction.Goto(parts[1]);
            case "if-goto" -> new VmInstruction.IfGoto(parts[1]);
            case "function" -> new VmInstruction.Function(parts[1], Integer.parseInt(parts[2]));
            case "call" -> new VmInstruction.Call(parts[1], Integer.parseInt(parts[2]));
            case "return" -> new VmInstruction.Return();
            default -> new VmInstruction.Arithmetic(VmArithmeticCommand.valueOf(parts[0].toUpperCase(Locale.ROOT)));
        };
    }
}
