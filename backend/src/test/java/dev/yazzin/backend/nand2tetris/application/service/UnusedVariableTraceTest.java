package dev.yazzin.backend.nand2tetris.application.service;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.model.fragment.AstFragmentType;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule;
import dev.yazzin.backend.shared.application.model.CompilationOutcome;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.shared.domain.model.trace.CompilationTrace;
import dev.yazzin.backend.shared.domain.model.trace.representation.content.TextContent;
import dev.yazzin.backend.support.source.JackSourceTestFactory;
import dev.yazzin.backend.support.trace.TraceProjectionTestFactory;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("Tracing unused variable elimination")
class UnusedVariableTraceTest {
    @Test
    @DisplayName("Constant propagation and dead assignment elimination leave the demo local removable")
    void removesDemoDeclaration() {
        // Arrange
        SourceDocument source = JackSourceTestFactory.optimizationProgram("unused-variable", "OptimizationDemo.jack");

        // Act
        CompilationTrace trace = compileTrace(source, EnumSet.allOf(OptimizationRule.class));

        // Assert
        assertThat(trace.optimizationSteps().getLast().rule()).isEqualTo("UNUSED_VARIABLE_ELIMINATION");
        assertThat(textOf(trace, "Optimized Jack")).contains("return 15;").doesNotContain("var int result;");
        assertThat(textOf(trace, "VM")).contains("function OptimizationDemo.value 0\npush constant 15\nreturn");
    }

    @Test
    @DisplayName("The rule alone keeps referenced declarations and compacts the remaining VM slots")
    void removesOnlyUnreferencedDeclarations() {
        // Arrange
        SourceDocument source = JackSourceTestFactory.optimizationProgram("unused-variable", "LocalSlots.jack");
        Set<OptimizationRule> selectedRules = Set.of(OptimizationRule.UNUSED_VARIABLE_ELIMINATION);

        // Act
        CompilationTrace trace = compileTrace(source, selectedRules);

        // Assert
        assertThat(trace.optimizationSteps()).hasSize(1);
        assertThat(textOf(trace, "Optimized Jack"))
                .contains("if (false)", "var int result;", "var int writeOnly;")
                .doesNotContain("var int unused;");
        assertThat(textOf(trace, "VM"))
                .contains(
                        "function LocalSlots.value 2",
                        "push constant 15\npop local 0",
                        "call LocalSlots.effect 0\npop local 1",
                        "push local 0\nreturn");
        AstStepAssertions removal = new AstStepAssertions(trace, 0);
        removal.assertChange(
                OptimizationRule.UNUSED_VARIABLE_ELIMINATION,
                removal.before("Function LocalSlots.value", "Local int unused"));
        removal.assertChangeTypes(AstFragmentType.VAR_DEC_NODE);
        removal.assertRetained("Function LocalSlots.value", "Local int result");
        removal.assertRetained("Function LocalSlots.value", "Local int writeOnly");
    }

    @Test
    @DisplayName("An unused static is removed and all subroutines share the compact static slots")
    void removesUnusedStaticAndPreservesFieldLayout() {
        // Arrange
        SourceDocument source = JackSourceTestFactory.optimizationProgram("unused-variable", "StaticSlots.jack");

        // Act
        CompilationTrace trace = compileTrace(source, Set.of(OptimizationRule.UNUSED_VARIABLE_ELIMINATION));

        // Assert
        assertThat(trace.optimizationSteps()).hasSize(1);
        AstStepAssertions removal = new AstStepAssertions(trace, 0);
        removal.assertChange(OptimizationRule.UNUSED_VARIABLE_ELIMINATION, removal.before("Static int unused"));
        removal.assertChangeTypes(AstFragmentType.CLASS_VAR_DEC_NODE);
        removal.assertRetained("Static int count");
        removal.assertRetained("Static Array values");
        removal.assertRetained("Static int writeOnly");
        removal.assertRetained("Field int reserved");
        removal.assertRetained("Field int value");

        assertThat(textOf(trace, "Optimized Jack"))
                .doesNotContain("static int unused")
                .contains("static int count;", "field int reserved;", "field int value;", "static int writeOnly;");
        assertThat(textOf(trace, "VM"))
                .contains(
                        "push argument 0\npop static 0",
                        "push constant 1\npop static 2",
                        "push static 1\npush static 0\nadd",
                        "push this 1");
    }

    /** Compiles a scenario through the project VM stage with the supplied rules. */
    private CompilationTrace compileTrace(SourceDocument source, Set<OptimizationRule> optimizationRules) {
        CompilationOutcome.Success outcome = (CompilationOutcome.Success)
                TraceProjectionTestFactory.service().compile(List.of(source), optimizationRules, List.of());
        return outcome.trace();
    }

    /** Returns the latest rendered text for a representation that can appear in several steps. */
    private String textOf(CompilationTrace trace, String displayName) {
        return trace.representations().stream()
                .filter(representation -> representation.displayName().equals(displayName))
                .map(representation -> ((TextContent) representation.content()).text())
                .toList()
                .getLast();
    }
}
