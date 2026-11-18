package dev.yazzin.backend.nand2tetris.infrastructure.os;

import dev.yazzin.backend.nand2tetris.domain.model.vm.RenderedVmModule;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmInstruction;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmModule;
import dev.yazzin.backend.nand2tetris.infrastructure.vm.VmInstructionParser;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

/** Loads the bundled OS without exposing resource access to Domain. */
public final class OsVmModuleLoader {
    private final VmInstructionParser vmInstructionParser = new VmInstructionParser();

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
            if (input == null) {
                throw new IllegalStateException("Missing OS resource: " + resource);
            }
            String text = new String(input.readAllBytes(), StandardCharsets.UTF_8);
            List<VmInstruction> instructions = new ArrayList<>();
            for (String line : text.lines().toList()) {
                String command = line.split("//", 2)[0].strip();
                if (command.isEmpty()) {
                    continue;
                }
                instructions.add(vmInstructionParser.parseInstruction(command));
            }
            VmModule module = new VmModule(name, instructions);
            return new RenderedVmModule(module, text);
        } catch (IOException | IllegalArgumentException exception) {
            throw new IllegalStateException("Cannot load OS resource: " + resource, exception);
        }
    }
}
