package dev.yazzin.backend.domain.model.compiler;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.catchThrowable;

import dev.yazzin.backend.domain.model.compiler.ast.nodes.*;
import dev.yazzin.backend.domain.model.compiler.ast.types.*;
import dev.yazzin.backend.domain.model.compiler.diagnostic.CompilationDiagnostic;
import dev.yazzin.backend.domain.model.compiler.diagnostic.CompilationPhase;
import dev.yazzin.backend.domain.model.compiler.diagnostic.DiagnosticCode;
import dev.yazzin.backend.domain.model.compiler.source.SourceSpan;
import dev.yazzin.backend.domain.model.compiler.symbol.*;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("AST and analysis result immutability")
class CompilerModelTest {
    @Test
    @DisplayName("Parameters, class declarations and call arguments copy their input collections")
    void freezesExtendedAstCollections() {
        //Arrange
        List<JackType> parameterTypes = new ArrayList<>(List.of(JackType.INT));
        SubroutineSymbol target =
                new SubroutineSymbol("Main", "value", SubroutineKind.FUNCTION, JackType.INT, parameterTypes);
        List<ExpressionNode> arguments = new ArrayList<>(List.of(new IntegerLiteralNode(2)));
        VariableDeclarationNode parameter =
                new VariableDeclarationNode(new VariableSymbol("input", JackType.INT, VariableKind.ARGUMENT, 0));
        List<VariableDeclarationNode> parameters = new ArrayList<>(List.of(parameter));
        List<VariableDeclarationNode> classDeclarations = new ArrayList<>(List.of(
                new VariableDeclarationNode(new VariableSymbol("count", JackType.INT, VariableKind.STATIC, 0))));

        //Act
        SubroutineCallNode call = new SubroutineCallNode(target, Optional.empty(), arguments);
        SubroutineNode subroutine =
                new SubroutineNode(target, parameters, List.of(), new StatementBlockNode(List.of()));
        ClassNode owner = new ClassNode("Main", classDeclarations, List.of(subroutine));
        parameterTypes.clear();
        arguments.clear();
        parameters.clear();
        classDeclarations.clear();

        //Assert
        assertThat(target.parameterTypes()).containsExactly(JackType.INT);
        assertThat(call.arguments()).containsExactly(new IntegerLiteralNode(2));
        assertThat(subroutine.parameters()).containsExactly(parameter);
        assertThat(owner.classDeclarations()).hasSize(1);
        assertThatThrownBy(() -> target.parameterTypes().clear()).isInstanceOf(UnsupportedOperationException.class);
        assertThatThrownBy(() -> call.arguments().clear()).isInstanceOf(UnsupportedOperationException.class);
        assertThatThrownBy(() -> subroutine.parameters().clear()).isInstanceOf(UnsupportedOperationException.class);
        assertThatThrownBy(() -> owner.classDeclarations().clear()).isInstanceOf(UnsupportedOperationException.class);
    }

    @Test
    @DisplayName("Class, function and block collections are copied and immutable")
    void freezesAstChildren() {
        //Arrange
        List<VariableDeclarationNode> localDeclarations = new ArrayList<>(
                List.of(new VariableDeclarationNode(new VariableSymbol("x", JackType.INT, VariableKind.LOCAL, 0))));
        List<StatementNode> statements = new ArrayList<>(List.of(new ReturnStatementNode(Optional.empty())));
        StatementBlockNode body = new StatementBlockNode(statements);
        SubroutineNode function = new SubroutineNode(
                new SubroutineSymbol("Main", "main", SubroutineKind.FUNCTION, JackType.VOID, List.of()),
                List.of(),
                localDeclarations,
                body);
        List<SubroutineNode> functions = new ArrayList<>(List.of(function));
        ClassNode owner = new ClassNode("Main", List.of(), functions);

        //Act
        localDeclarations.clear();
        statements.clear();
        functions.clear();

        //Assert
        assertThat(owner.subroutines()).containsExactly(function);
        assertThat(function.localDeclarations())
                .extracting(declaration -> declaration.variableSymbol().variableName())
                .containsExactly("x");
        assertThat(body.statements()).hasSize(1);
        assertThatThrownBy(() -> owner.subroutines().clear()).isInstanceOf(UnsupportedOperationException.class);
        assertThatThrownBy(() -> function.localDeclarations().clear())
                .isInstanceOf(UnsupportedOperationException.class);
        assertThatThrownBy(() -> body.statements().clear()).isInstanceOf(UnsupportedOperationException.class);
    }

    @Test
    @DisplayName("Analysis failures copy their nonempty diagnostics")
    void freezesFailureDiagnostics() {
        //Arrange
        CompilationDiagnostic diagnostic = new CompilationDiagnostic(
                DiagnosticCode.MISSING_RETURN,
                CompilationPhase.SEMANTIC_ANALYSIS,
                "Missing return.",
                "Main.jack",
                Optional.of(new SourceSpan(0, 3)),
                1,
                1);
        List<CompilationDiagnostic> mutable = new ArrayList<>(List.of(diagnostic));

        //Act
        JackAstCompilationResult.Failure analyzed = new JackAstCompilationResult.Failure(mutable);
        mutable.clear();

        //Assert
        assertThat(analyzed.diagnostics()).containsExactly(diagnostic);
        assertThatThrownBy(() -> analyzed.diagnostics().clear()).isInstanceOf(UnsupportedOperationException.class);
    }

    @Test
    @DisplayName("A failure needs diagnostics and an analysis success needs an AST list")
    void rejectsIncompleteResults() {
        //Arrange
        List<CompilationDiagnostic> empty = List.of();

        //Act
        Throwable analysisFailure = catchThrowable(() -> new JackAstCompilationResult.Failure(empty));
        Throwable missingAst = catchThrowable(() -> new JackAstCompilationResult.Success(null));

        //Assert
        assertThat(analysisFailure).isInstanceOf(IllegalArgumentException.class);
        assertThat(missingAst).isInstanceOf(NullPointerException.class);
    }
}
