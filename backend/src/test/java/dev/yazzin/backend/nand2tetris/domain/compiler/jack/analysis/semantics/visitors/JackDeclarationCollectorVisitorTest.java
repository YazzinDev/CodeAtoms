package dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.semantics.visitors;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.semantics.diagnostics.JackSemanticDiagnostics;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.semantics.symbols.JackClassScope;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.semantics.symbols.JackProgramSymbolTable;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.syntax.JackSourceParser;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.syntax.ParsedJackSource;
import dev.yazzin.backend.nand2tetris.domain.model.jack.symbol.JackType;
import dev.yazzin.backend.nand2tetris.domain.model.jack.symbol.SubroutineKind;
import dev.yazzin.backend.nand2tetris.domain.model.jack.symbol.SubroutineSymbol;
import dev.yazzin.backend.nand2tetris.domain.model.jack.symbol.VariableKind;
import dev.yazzin.backend.nand2tetris.domain.model.jack.symbol.VariableSymbol;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("Program-wide declaration collection before semantic body checks")
class JackDeclarationCollectorVisitorTest {
    @Test
    @DisplayName("Collection retains class storage and ordered parameter types without checking bodies")
    void collectsDeclarationsWithoutCheckingBodies() {
        // Arrange
        SourceDocument source = declarationsWithInvalidBody();
        ParsedJackSource parsedSource = new JackSourceParser().parse(source);
        JackProgramSymbolTable symbolTable = new JackProgramSymbolTable();
        JackSemanticDiagnostics diagnostics = new JackSemanticDiagnostics(parsedSource);
        JackDeclarationCollectorVisitor visitor = new JackDeclarationCollectorVisitor(symbolTable, diagnostics);

        // Act
        visitor.visit(parsedSource.tree());

        // Assert
        assertThat(parsedSource.diagnostics()).isEmpty();
        assertThat(diagnostics.diagnostics()).isEmpty();
        JackClassScope classScope = symbolTable.classScope("Counter");
        assertThat(classScope.resolveVariable("instances"))
                .isEqualTo(new VariableSymbol("instances", JackType.INT, VariableKind.STATIC, 0));
        assertThat(classScope.resolveVariable("limit"))
                .isEqualTo(new VariableSymbol("limit", JackType.INT, VariableKind.STATIC, 1));
        assertThat(classScope.resolveVariable("value"))
                .isEqualTo(new VariableSymbol("value", JackType.INT, VariableKind.FIELD, 0));
        SubroutineSymbol signature = symbolTable.resolveSubroutine("Counter.link");
        assertThat(signature.kind()).isEqualTo(SubroutineKind.METHOD);
        assertThat(signature.returnType()).isEqualTo(new JackType("Counter"));
        assertThat(signature.parameterTypes())
                .containsExactly(JackType.CHAR, new JackType("Counter"), JackType.BOOLEAN);
        assertThat(symbolTable.subroutineScope("Counter.link")).isNull();
    }

    /** Duplicate locals and an unknown assignment target expose accidental body checking. */
    private SourceDocument declarationsWithInvalidBody() {
        return new SourceDocument("Counter.jack", """
        class Counter {
          static int instances, limit;
          field int value;
          method Counter link(char label, Counter other, boolean enabled) {
            var int duplicate, duplicate;
            let missing = 0;
            return other;
          }
        }
        """);
    }
}
