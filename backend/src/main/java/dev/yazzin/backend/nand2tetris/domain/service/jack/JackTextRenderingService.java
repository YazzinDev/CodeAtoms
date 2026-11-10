package dev.yazzin.backend.nand2tetris.domain.service.jack;

import dev.yazzin.backend.nand2tetris.domain.model.jack.AstNodeTextSpan;
import dev.yazzin.backend.nand2tetris.domain.model.jack.RenderedJackClass;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.*;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.types.KeywordConstant;
import dev.yazzin.backend.nand2tetris.domain.model.jack.symbol.SubroutineSymbol;
import dev.yazzin.backend.nand2tetris.domain.model.jack.symbol.VariableKind;
import dev.yazzin.backend.nand2tetris.domain.model.jack.symbol.VariableSymbol;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import dev.yazzin.backend.shared.domain.model.source.SourceSpan;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import lombok.NonNull;

/** Turns checked class ASTs into JACK text and records node ranges and parents for trace collection. */
public final class JackTextRenderingService {
    /** Returns a separate JACK document for each class in the given AST state, keeping class order. */
    public List<RenderedJackClass> renderClasses(@NonNull List<ClassNode> classNodesToRender) {
        return renderClasses(classNodesToRender, CompilationObserver.NONE);
    }

    /** Renders each class in order and reports its text and node ranges to the observer. */
    public List<RenderedJackClass> renderClasses(
            @NonNull List<ClassNode> classNodesToRender, @NonNull CompilationObserver compilationObserver) {
        return classNodesToRender.stream()
                .map(classNodeToRender -> render(classNodeToRender, compilationObserver))
                .toList();
    }

    /** Returns the class AST with its generated JACK text and node ranges. Each call uses a separate visitor. */
    public RenderedJackClass render(@NonNull ClassNode classNodeToRender) {
        return render(classNodeToRender, CompilationObserver.NONE);
    }

    /** Reports the completed class document so trace collection uses the same text and node ranges as the caller. */
    public RenderedJackClass render(
            @NonNull ClassNode classNodeToRender, @NonNull CompilationObserver compilationObserver) {
        JackRenderingVisitor visitor = new JackRenderingVisitor();
        visitor.visitClass(classNodeToRender);
        RenderedJackClass renderedJackClass =
                new RenderedJackClass(classNodeToRender, visitor.text.toString(), visitor.nodeSpans);
        compilationObserver.jackClassRendered(renderedJackClass);
        return renderedJackClass;
    }

    /** Writes JACK text for one class and records a text range for each node that produces characters. */
    private static final class JackRenderingVisitor {
        private final StringBuilder text = new StringBuilder();
        private final List<AstNodeTextSpan> nodeSpans = new ArrayList<>();
        private final Deque<AstNode> renderingNodes = new ArrayDeque<>();
        private int indentation;

        /** Chooses the rendering method for the statement, such as an assignment, loop or return. */
        private void visitStatement(StatementNode statement) {
            switch (statement) {
                case LetStatementNode assignment -> visitAssignment(assignment);
                case IfStatementNode conditional -> visitConditional(conditional);
                case WhileStatementNode loop -> visitLoop(loop);
                case DoStatementNode discarded -> visitDoStatement(discarded);
                case ReturnStatementNode returned -> visitReturn(returned);
            }
        }

        /** Chooses the rendering method for the expression, such as a literal, operation or function call. */
        private void visitExpression(ExpressionNode expression) {
            switch (expression) {
                case BinaryExpressionNode binary -> visitBinaryExpression(binary);
                case UnaryExpressionNode unary -> visitUnaryExpression(unary);
                case ArrayAccessNode array -> visitArrayAccess(array);
                case SubroutineCallNode call -> visitCall(call);
                case VariableReferenceNode reference -> visitVariableReference(reference);
                case IntegerLiteralNode literal -> visitIntegerLiteral(literal);
                case StringLiteralNode literal -> visitStringLiteral(literal);
                case KeywordConstantNode keyword -> visitKeywordConstant(keyword);
            }
        }

        /** Keeps the current node on the stack so nested visits can record their actual parent. */
        private int startNodeSpan(AstNode node) {
            renderingNodes.push(node);
            return text.length();
        }

        /** Records the node's range and parent after its children. Empty blocks have no text range or children. */
        private void recordNodeSpan(AstNode node, int startOffset) {
            renderingNodes.pop();
            int endOffset = text.length() - 1;
            while (startOffset <= endOffset && Character.isWhitespace(text.charAt(startOffset))) startOffset++;
            while (endOffset >= startOffset && Character.isWhitespace(text.charAt(endOffset))) endOffset--;
            if (startOffset > endOffset) return;
            SourceSpan span = new SourceSpan(startOffset, endOffset);
            AstNodeTextSpan nodeSpan = new AstNodeTextSpan(node, span, Optional.ofNullable(renderingNodes.peek()));
            nodeSpans.add(nodeSpan);
        }

        /** Writes the class with declarations in AST order so compiling the text assigns variables the same indexes. */
        private void visitClass(ClassNode classNodeToRender) {
            int startOffset = startNodeSpan(classNodeToRender);
            text.append("class ").append(classNodeToRender.name()).append(" {\n");
            indentation++;
            visitDeclarations(classNodeToRender.classDeclarations());
            for (SubroutineNode subroutine : classNodeToRender.subroutines()) {
                text.append('\n');
                appendIndentation();
                visitSubroutine(subroutine);
                text.append('\n');
            }
            indentation--;
            text.append('}');
            recordNodeSpan(classNodeToRender, startOffset);
        }

        /** Writes the subroutine signature and body. The current object is not written as an extra method parameter. */
        private void visitSubroutine(SubroutineNode subroutine) {
            int startOffset = startNodeSpan(subroutine);
            SubroutineSymbol symbol = subroutine.subroutineSymbol();
            text.append(symbol.kind().name().toLowerCase(Locale.ROOT))
                    .append(' ')
                    .append(symbol.returnType().name())
                    .append(' ')
                    .append(symbol.subroutineName())
                    .append('(');
            visitParameters(subroutine.parameters());
            text.append(") {\n");
            indentation++;
            visitDeclarations(subroutine.localDeclarations());
            visitStatementBlock(subroutine.body());
            indentation--;
            appendIndentation();
            text.append('}');
            recordNodeSpan(subroutine, startOffset);
        }

        /** Writes one declaration per variable so each variable has a separate text range. */
        private void visitDeclaration(VariableDeclarationNode declaration) {
            int startOffset = startNodeSpan(declaration);
            VariableSymbol symbol = declaration.variableSymbol();
            String prefix = switch (symbol.kind()) {
                case STATIC -> "static ";
                case FIELD -> "field ";
                case LOCAL -> "var ";
                case ARGUMENT -> "";
            };
            text.append(prefix).append(symbol.type().name()).append(' ').append(symbol.variableName());
            if (symbol.kind() != VariableKind.ARGUMENT) text.append(';');
            recordNodeSpan(declaration, startOffset);
        }

        /** Writes statements in AST order. The surrounding subroutine, if or while writes the braces. */
        private void visitStatementBlock(StatementBlockNode block) {
            int startOffset = startNodeSpan(block);
            for (StatementNode statement : block.statements()) {
                appendIndentation();
                visitStatement(statement);
                text.append('\n');
            }
            recordNodeSpan(block, startOffset);
        }

        /** Writes each declaration on its own indented line. The indentation is outside the declaration's range. */
        private void visitDeclarations(List<VariableDeclarationNode> declarations) {
            for (VariableDeclarationNode declaration : declarations) {
                appendIndentation();
                visitDeclaration(declaration);
                text.append('\n');
            }
        }

        /** Writes four spaces for each indentation level, regardless of the original source formatting. */
        private void appendIndentation() {
            text.append("    ".repeat(indentation));
        }

        /** Writes a let statement and records separate ranges for its assignment target and value expression. */
        private void visitAssignment(LetStatementNode assignment) {
            int startOffset = startNodeSpan(assignment);
            text.append("let ");
            visitAssignmentTarget(assignment.target());
            text.append(" = ");
            visitExpression(assignment.assignedExpression());
            text.append(';');
            recordNodeSpan(assignment, startOffset);
        }

        /** Writes the assigned variable or array element. The target range includes the array index when present. */
        private void visitAssignmentTarget(AssignmentTargetNode target) {
            int startOffset = startNodeSpan(target);
            text.append(target.variableSymbol().variableName());
            if (target.arrayIndex().isPresent()) {
                text.append('[');
                visitExpression(target.arrayIndex().orElseThrow());
                text.append(']');
            }
            recordNodeSpan(target, startOffset);
        }

        /** Writes the if condition and branches, including an else block when it exists in the AST but is empty. */
        private void visitConditional(IfStatementNode conditional) {
            int startOffset = startNodeSpan(conditional);
            text.append("if (");
            visitExpression(conditional.condition());
            text.append(") ");
            renderBracedBlock(conditional.thenBlock());
            if (conditional.elseBlock().isPresent()) {
                text.append(" else ");
                renderBracedBlock(conditional.elseBlock().orElseThrow());
            }
            recordNodeSpan(conditional, startOffset);
        }

        /** Writes a while statement with separate ranges for its condition and body. */
        private void visitLoop(WhileStatementNode loop) {
            int startOffset = startNodeSpan(loop);
            text.append("while (");
            visitExpression(loop.condition());
            text.append(") ");
            renderBracedBlock(loop.body());
            recordNodeSpan(loop, startOffset);
        }

        /** Writes braces around the statements. The braces are outside the statement block's own text range. */
        private void renderBracedBlock(StatementBlockNode block) {
            text.append("{\n");
            indentation++;
            visitStatementBlock(block);
            indentation--;
            appendIndentation();
            text.append('}');
        }

        /** Writes a return statement with a value only when the AST contains a return expression. */
        private void visitReturn(ReturnStatementNode returned) {
            int startOffset = startNodeSpan(returned);
            text.append("return");
            if (returned.returnExpression().isPresent()) {
                text.append(' ');
                visitExpression(returned.returnExpression().orElseThrow());
            }
            text.append(';');
            recordNodeSpan(returned, startOffset);
        }

        /** Wraps the operation in parentheses so parsing the generated JACK preserves the AST's calculation order. */
        private void visitBinaryExpression(BinaryExpressionNode binary) {
            int startOffset = startNodeSpan(binary);
            text.append('(');
            visitExpression(binary.left());
            text.append(' ');
            visitOperator(binary.operator());
            text.append(' ');
            visitExpression(binary.right());
            text.append(')');
            recordNodeSpan(binary, startOffset);
        }

        /** Writes calls with a class or object prefix, except calls on the current object, which need no prefix. */
        private void visitCall(SubroutineCallNode call) {
            int startOffset = startNodeSpan(call);
            if (call.receiver().isEmpty()) {
                text.append(call.targetSubroutine().className()).append('.');
            } else {
                ExpressionNode receiver = call.receiver().orElseThrow();
                // A call on the current object omits the this prefix, so that receiver has no text range.
                if (!(receiver instanceof KeywordConstantNode keyword && keyword.constant() == KeywordConstant.THIS)) {
                    visitExpression(receiver);
                    text.append('.');
                }
            }
            text.append(call.targetSubroutine().subroutineName()).append('(');
            visitArguments(call.arguments());
            text.append(')');
            recordNodeSpan(call, startOffset);
        }

        /** Writes comma-separated parameters, including each parameter's type in its declaration range. */
        private void visitParameters(List<VariableDeclarationNode> parameters) {
            for (int parameterIndex = 0; parameterIndex < parameters.size(); parameterIndex++) {
                if (parameterIndex > 0) text.append(", ");
                visitDeclaration(parameters.get(parameterIndex));
            }
        }

        /** Writes arguments in AST order. Commas and spaces between arguments are outside their individual ranges. */
        private void visitArguments(List<ExpressionNode> arguments) {
            for (int argumentIndex = 0; argumentIndex < arguments.size(); argumentIndex++) {
                if (argumentIndex > 0) text.append(", ");
                visitExpression(arguments.get(argumentIndex));
            }
        }

        /** Writes the call inside a do statement and records the complete statement's text range. */
        private void visitDoStatement(DoStatementNode discarded) {
            int startOffset = startNodeSpan(discarded);
            text.append("do ");
            visitCall(discarded.call());
            text.append(';');
            recordNodeSpan(discarded, startOffset);
        }

        /** Wraps the unary operation in parentheses so it stays grouped when the generated JACK is parsed. */
        private void visitUnaryExpression(UnaryExpressionNode unary) {
            int startOffset = startNodeSpan(unary);
            text.append('(');
            visitOperator(unary.operator());
            visitExpression(unary.operand());
            text.append(')');
            recordNodeSpan(unary, startOffset);
        }

        /** Writes an array read and gives its index expression a separate text range. */
        private void visitArrayAccess(ArrayAccessNode array) {
            int startOffset = startNodeSpan(array);
            text.append(array.variableSymbol().variableName()).append('[');
            visitExpression(array.indexExpression());
            text.append(']');
            recordNodeSpan(array, startOffset);
        }

        /** Writes the name of the variable identified by the AST node and records its text range. */
        private void visitVariableReference(VariableReferenceNode reference) {
            int startOffset = startNodeSpan(reference);
            text.append(reference.variableSymbol().variableName());
            recordNodeSpan(reference, startOffset);
        }

        /** Writes the integer literal as decimal digits and records its text range. */
        private void visitIntegerLiteral(IntegerLiteralNode literal) {
            int startOffset = startNodeSpan(literal);
            text.append(literal.literalValue());
            recordNodeSpan(literal, startOffset);
        }

        /** Writes the string unchanged between quotes. Its text range includes both quotes. */
        private void visitStringLiteral(StringLiteralNode literal) {
            int startOffset = startNodeSpan(literal);
            text.append('"').append(literal.literalValue()).append('"');
            recordNodeSpan(literal, startOffset);
        }

        /** Writes the keyword in lowercase without depending on the computer's language settings. */
        private void visitKeywordConstant(KeywordConstantNode keyword) {
            int startOffset = startNodeSpan(keyword);
            text.append(keyword.constant().name().toLowerCase(Locale.ROOT));
            recordNodeSpan(keyword, startOffset);
        }

        /** Writes the JACK operator symbol and records its text range. */
        private void visitOperator(OperatorNode operator) {
            int startOffset = startNodeSpan(operator);
            text.append(
                    switch (operator.operator()) {
                        case ADD -> '+';
                        case SUBTRACT, NEGATE -> '-';
                        case MULTIPLY -> '*';
                        case DIVIDE -> '/';
                        case AND -> '&';
                        case OR -> '|';
                        case LESS_THAN -> '<';
                        case GREATER_THAN -> '>';
                        case EQUAL -> '=';
                        case NOT -> '~';
                    });
            recordNodeSpan(operator, startOffset);
        }
    }
}
