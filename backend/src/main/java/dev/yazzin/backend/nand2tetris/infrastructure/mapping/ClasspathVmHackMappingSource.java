package dev.yazzin.backend.nand2tetris.infrastructure.mapping;

import dev.yazzin.backend.nand2tetris.application.port.VmHackMappingSource;
import dev.yazzin.backend.nand2tetris.domain.model.hack.VmHackMapping;
import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Loads the complete mapping resource for each compilation. */
public final class ClasspathVmHackMappingSource implements VmHackMappingSource {
    /** Keeps JSON and classpath access outside Application and Domain. */
    @Override
    public List<VmHackMapping> loadMappings() {
        try (InputStream stream = getClass().getResourceAsStream("/mappings/vm-hack-mappings.json")) {
            if (stream == null) throw new IllegalStateException("Missing VM-to-Hack mapping resource");
            JsonNode root = JsonMapper.builder().build().readTree(stream);
            JsonNode entries = root.get("mappings");
            if (entries == null || !entries.isArray()) throw new IllegalStateException("Expected mappings array");
            List<VmHackMapping> mappings = new ArrayList<>();
            for (JsonNode entry : entries) mappings.add(readMapping(entry));
            return List.copyOf(mappings);
        } catch (IOException exception) {
            throw new IllegalStateException("Cannot read VM-to-Hack mappings", exception);
        }
    }

    /** Rejects malformed resource entries instead of silently treating them as empty rules. */
    private VmHackMapping readMapping(JsonNode entry) {
        JsonNode vm = entry.get("vm");
        JsonNode hack = entry.get("hack");
        if (vm == null || !vm.isString() || hack == null || !hack.isArray())
            throw new IllegalStateException("Expected vm string and hack array");
        List<String> lines = new ArrayList<>();
        for (JsonNode line : hack) {
            if (!line.isString()) throw new IllegalStateException("Expected Hack instruction string");
            lines.add(line.asString());
        }
        return new VmHackMapping(vm.asString(), lines);
    }
}
