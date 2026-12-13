package dev.yazzin.backend.nand2tetris.infrastructure.mapping;

import static dev.yazzin.backend.nand2tetris.infrastructure.mapping.LocalVmHackMappingAssumptions.RESOURCE_PATH;

import dev.yazzin.backend.nand2tetris.domain.model.hack.VmHackMapping;
import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Loads optional local mapping solutions for tests that execute Hack output. */
public final class ClasspathVmHackMappingSource {
    /** Loads the local VM-to-Hack mappings used by compiler tests. */
    public List<VmHackMapping> loadMappings() {
        try (InputStream stream = getClass().getResourceAsStream(RESOURCE_PATH)) {
            if (stream == null) {
                throw new IllegalStateException("Local VM-to-Hack mappings are unavailable: " + RESOURCE_PATH);
            }
            JsonNode root = JsonMapper.builder().build().readTree(stream);
            JsonNode entries = root.get("mappings");
            if (entries == null || !entries.isArray()) {
                throw new IllegalStateException("Expected mappings array");
            }
            List<VmHackMapping> mappings = new ArrayList<>();
            for (JsonNode entry : entries) {
                mappings.add(readMapping(entry));
            }
            return List.copyOf(mappings);
        } catch (IOException exception) {
            throw new IllegalStateException("Cannot read VM-to-Hack mappings", exception);
        }
    }

    /** Gives a constant push a known instruction block for checking literal and address ranges. */
    public List<VmHackMapping> withLiteralExpansion() {
        List<VmHackMapping> mappings = new ArrayList<>(loadMappings());
        mappings.removeIf(rule -> rule.vm().startsWith("push constant "));
        mappings.add(new VmHackMapping(
                "push constant {number}", List.of("@{number}", "D=A", "@SP", "M=M+1", "A=M-1", "M=D")));
        return List.copyOf(mappings);
    }

    /** One push and 32,767 return instructions place the final label just outside Hack ROM. */
    public List<VmHackMapping> withLabelBeyondRom() {
        List<String> instructions = new ArrayList<>(Collections.nCopies(32767, "@0"));
        instructions.add("(END)");

        List<VmHackMapping> mappings = new ArrayList<>(loadMappings());
        mappings.removeIf(rule -> rule.vm().startsWith("function ")
                || rule.vm().startsWith("push constant ")
                || rule.vm().equals("return"));
        mappings.add(new VmHackMapping("function {name} {count}", List.of("({name})")));
        mappings.add(new VmHackMapping("push constant {value}", List.of("@{value}")));
        mappings.add(new VmHackMapping("return", instructions));
        return List.copyOf(mappings);
    }

    /** Rejects malformed resource entries instead of silently treating them as empty rules. */
    private VmHackMapping readMapping(JsonNode entry) {
        JsonNode vm = entry.get("vm");
        JsonNode hack = entry.get("hack");
        if (vm == null || !vm.isString() || hack == null || !hack.isArray()) {
            throw new IllegalStateException("Expected vm string and hack array");
        }
        List<String> lines = new ArrayList<>();
        for (JsonNode line : hack) {
            if (!line.isString()) {
                throw new IllegalStateException("Expected Hack instruction string");
            }
            lines.add(line.asString());
        }
        return new VmHackMapping(vm.asString(), lines);
    }
}
