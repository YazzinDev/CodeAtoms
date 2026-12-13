package dev.yazzin.backend.nand2tetris.application.service;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.model.fragment.AstFragmentType;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule;
import dev.yazzin.backend.shared.application.model.CompilationOutcome;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.shared.domain.model.trace.CompilationTrace;
import dev.yazzin.backend.shared.domain.model.trace.representation.Representation;
import dev.yazzin.backend.shared.domain.model.trace.representation.content.TextContent;
import dev.yazzin.backend.support.source.JackSourceTestFactory;
import dev.yazzin.backend.support.trace.TraceProjectionTestFactory;
import java.util.EnumSet;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("Tracing constant propagation")
class ConstantPropagationTraceTest {
    @Test
    @DisplayName("A local read maps to its replacement in the next AST and JACK state")
    void tracesLocalReadReplacement() {
        // Arrange
        SourceDocument source = JackSourceTestFactory.optimizationProgram("constant-propagation", "LocalConstant.jack");

        // Act
        CompilationOutcome.Success outcome = (CompilationOutcome.Success) TraceProjectionTestFactory.service()
                .compile(List.of(source), EnumSet.allOf(OptimizationRule.class), List.of());
        CompilationTrace trace = outcome.trace();
        Representation optimizedJack = trace.representations().stream()
                .filter(representation -> "Optimized Jack".equals(representation.displayName()))
                .findFirst()
                .orElseThrow();

        // Assert
        assertThat(((TextContent) optimizedJack.content()).text()).contains("return 5;");
        AstStepAssertions propagation = new AstStepAssertions(trace, 0);
        propagation.assertChange(
                OptimizationRule.CONSTANT_PROPAGATION,
                propagation.before("Function LocalConstant.value", "Statements", "Return", "Variable x"),
                propagation.after("Function LocalConstant.value", "Statements", "Return", "Integer 5"));
        propagation.assertChangeTypes(AstFragmentType.VARIABLE_REFERENCE_NODE, AstFragmentType.INTEGER_CONSTANT_NODE);

        // The identical literal in the assignment retains its own partner.
        propagation.assertRetained("Function LocalConstant.value", "Statements", "Let", "Integer 5");
        propagation.assertRetained("Function LocalConstant.value", "Statements", "Return");
    }
}
