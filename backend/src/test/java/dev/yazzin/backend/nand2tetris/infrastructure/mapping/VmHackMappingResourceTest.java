package dev.yazzin.backend.nand2tetris.infrastructure.mapping;

import static dev.yazzin.backend.support.source.CompilerTextFixtures.readLfText;
import static dev.yazzin.backend.nand2tetris.infrastructure.mapping.LocalVmHackMappingAssumptions.RESOURCE_PATH;
import static dev.yazzin.backend.nand2tetris.infrastructure.mapping.LocalVmHackMappingAssumptions.assumeLocalMappingsAvailable;
import static org.assertj.core.api.Assertions.assertThat;

import java.util.HashSet;
import java.util.Set;
import java.util.regex.Pattern;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@DisplayName("VM-to-Hack mapping resource conventions")
class VmHackMappingResourceTest {
    @Test
    @DisplayName("Mapping placeholders come from VM patterns or the static class context")
    void usesPlainSymbolsAndDeclaredParameters() throws Exception {
        assumeLocalMappingsAvailable();

        // Arrange
        Pattern parameter = Pattern.compile("\\{(\\w+)\\}");
        JsonMapper mapper = JsonMapper.builder().build();
        String resource = readLfText(RESOURCE_PATH);

        // Act
        JsonNode mappings = mapper.readTree(resource).path("mappings");

        // Assert
        assertThat(mappings.size()).isEqualTo(32);
        Set<String> patterns = new HashSet<>();
        for (JsonNode mapping : mappings) {
            String vm = mapping.path("vm").asString();
            assertThat(patterns.add(vm)).as(vm).isTrue();
            Set<String> parameters = new HashSet<>();
            parameter.matcher(vm).results().forEach(match -> parameters.add(match.group(1)));
            assertThat(mapping.path("hack").size()).as(vm).isPositive();
            for (JsonNode instruction : mapping.path("hack")) {
                String line = instruction.asString();
                assertThat(line).doesNotContain("$");
                if (line.contains("{class}")) {
                    assertThat(vm).isIn("push static {index}", "pop static {index}");
                    assertThat(line).isEqualTo("@{class}.{index}");
                    continue;
                }
                parameter
                        .matcher(line)
                        .results()
                        .forEach(match -> assertThat(parameters).as(vm).contains(match.group(1)));
            }
        }
    }
}
