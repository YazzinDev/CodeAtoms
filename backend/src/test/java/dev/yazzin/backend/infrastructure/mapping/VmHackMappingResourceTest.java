package dev.yazzin.backend.infrastructure.mapping;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.InputStream;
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
    @DisplayName("Mappings use plain symbols and only parameters declared in their VM pattern")
    void usesPlainSymbolsAndDeclaredParameters() throws Exception {
        //Arrange
        Pattern parameter = Pattern.compile("\\{(\\w+)\\}");
        JsonMapper mapper = JsonMapper.builder().build();

        //Act
        JsonNode mappings;
        try (InputStream input = getClass().getResourceAsStream("/mappings/vm-hack-mappings.json")) {
            assertThat(input).isNotNull();
            mappings = mapper.readTree(input).path("mappings");
        }

        //Assert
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
                parameter
                        .matcher(line)
                        .results()
                        .forEach(match -> assertThat(parameters).as(vm).contains(match.group(1)));
            }
        }
    }
}
