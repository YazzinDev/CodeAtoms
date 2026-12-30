package dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.ast.visitors;

import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.semantics.symbols.JackClassScope;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.semantics.symbols.JackProgramSymbolTable;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.semantics.symbols.JackSubroutineScope;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.syntax.ParsedJackSource;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.syntax.generated.JackParser;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.syntax.generated.JackParserBaseVisitor;
import dev.yazzin.backend.nand2tetris.domain.model.fragment.JackFragmentType;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.*;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.types.*;
import dev.yazzin.backend.nand2tetris.domain.model.jack.symbol.SubroutineSymbol;
import dev.yazzin.backend.nand2tetris.domain.model.jack.symbol.VariableSymbol;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import org.antlr.v4.runtime.Token;
import org.antlr.v4.runtime.tree.TerminalNode;

/**
 * Builds AST nodes from checked Jack source and reports their source constructs to the observer.
 */
public final class JackAstBuilderVisitor extends JackParserBaseVisitor<AstNode> {
    private final JackProgramSymbolTable symbolTable;
    private final JackSourceObservation observation;

    private String className;
    private JackSubroutineScope currentSubroutineScope;

    /** Sets up the symbol lookup and source observation for one document. */
    public JackAstBuilderVisitor(
            JackProgramSymbolTable symbolTable, ParsedJackSource parsedSource, CompilationObserver observer) {
        this.symbolTable = symbolTable;
        this.observation = new JackSourceObservation(parsedSource, observer);
    }

    /** Builds the class node with its variables and subroutines. */
    @Override
    public ClassNode visitClassDeclaration(JackParser.ClassDeclarationContext classDeclarationContext) {
        observation.enterJackObservation(JackFragmentType.CLASS, classDeclarationContext);
        className = classDeclarationContext.IDENTIFIER().getText();

        List<VariableDeclarationNode> classDeclarations = buildClassDeclarations(classDeclarationContext);
        List<SubroutineNode> subroutines = classDeclarationContext.subroutineDec().stream()
                .map(this::visitSubroutineDec)
                .toList();

        ClassNode classNode = new ClassNode(className, classDeclarations, subroutines);
        observation.finishJackObservationWithAstNode(classNode);
        return classNode;
    }

    /** Builds a declaration node for each field or static variable name. */
    private List<VariableDeclarationNode> buildClassDeclarations(
            JackParser.ClassDeclarationContext classDeclarationContext) {
        JackClassScope scope = symbolTable.classScope(className);
        List<VariableDeclarationNode> declarations = new ArrayList<>();

        for (JackParser.ClassVarDecContext classVariableDeclarationContext : classDeclarationContext.classVarDec()) {
            observation.enterJackObservation(JackFragmentType.CLASS_VAR_DEC, classVariableDeclarationContext);
            for (TerminalNode nameNode : classVariableDeclarationContext.IDENTIFIER()) {
                VariableSymbol variableSymbol = scope.resolveVariable(nameNode.getText());
                JackFragmentType type = classVariableDeclarationContext.STATIC() == null
                        ? JackFragmentType.FIELD_VARIABLE
                        : JackFragmentType.STATIC_VARIABLE;
                Token variableToken = nameNode.getSymbol();
                observation.enterJackObservation(type, variableToken, variableToken);
                VariableDeclarationNode declaration = new VariableDeclarationNode(variableSymbol);
                observation.finishJackObservationWithAstNode(declaration);
                declarations.add(declaration);
            }
            observation.exitJackObservation();
        }

        return declarations;
    }

    /** Builds a subroutine using the symbols already checked by semantic analysis. */
    @Override
    public SubroutineNode visitSubroutineDec(JackParser.SubroutineDecContext subroutineDeclarationContext) {
        observation.enterJackObservation(JackFragmentType.SUBROUTINE, subroutineDeclarationContext);
        // Reuse the scope created by semantic analysis so declarations and uses share symbols.
        String qualifiedName =
                className + "." + subroutineDeclarationContext.IDENTIFIER().getText();
        currentSubroutineScope = symbolTable.subroutineScope(qualifiedName);

        // Build parameter and local declarations from the symbols already stored in this scope.
        List<VariableDeclarationNode> parameters = subroutineDeclarationContext.parameterList().parameter().stream()
                .map(this::visitParameter)
                .toList();
        JackParser.SubroutineBodyContext subroutineBodyContext = subroutineDeclarationContext.subroutineBody();
        List<VariableDeclarationNode> localDeclarations = buildLocalDeclarations(subroutineBodyContext);

        // Build executable statements separately from declarations.
        JackParser.StatementsContext statementsContext = subroutineBodyContext.statements();
        StatementBlockNode body = visitStatements(statementsContext);

        SubroutineSymbol subroutineSymbol = symbolTable.resolveSubroutine(qualifiedName);
        SubroutineNode subroutineNode = new SubroutineNode(subroutineSymbol, parameters, localDeclarations, body);
        observation.finishJackObservationWithAstNode(subroutineNode);
        return subroutineNode;
    }

    /** Builds a parameter node using its existing symbol. */
    @Override
    public VariableDeclarationNode visitParameter(JackParser.ParameterContext parameterContext) {
        observation.enterJackObservation(JackFragmentType.PARAMETER, parameterContext);
        String parameterName = parameterContext.IDENTIFIER().getText();
        VariableSymbol parameterSymbol = currentSubroutineScope.resolveVariable(parameterName);

        VariableDeclarationNode variableDeclarationNode = new VariableDeclarationNode(parameterSymbol);
        observation.finishJackObservationWithAstNode(variableDeclarationNode);
        return variableDeclarationNode;
    }

    /** Builds local variable declarations using their existing symbols. */
    private List<VariableDeclarationNode> buildLocalDeclarations(
            JackParser.SubroutineBodyContext subroutineBodyContext) {
        List<VariableDeclarationNode> declarations = new ArrayList<>();

        for (JackParser.VarDecContext localVariableDeclarationContext : subroutineBodyContext.varDec()) {
            // Observe the complete declaration as the parent of its individual variables.
            observation.enterJackObservation(JackFragmentType.LOCAL_VAR_DEC, localVariableDeclarationContext);

            // Build and associate one AST declaration for each variable name.
            for (TerminalNode variableNameNode : localVariableDeclarationContext.IDENTIFIER()) {
                VariableSymbol symbol = currentSubroutineScope.resolveVariable(variableNameNode.getText());
                Token variableToken = variableNameNode.getSymbol();
                observation.enterJackObservation(JackFragmentType.LOCAL_VARIABLE, variableToken, variableToken);
                VariableDeclarationNode declaration = new VariableDeclarationNode(symbol);
                observation.finishJackObservationWithAstNode(declaration);
                declarations.add(declaration);
            }
            observation.exitJackObservation();
        }

        return declarations;
    }

    /** Builds a statement block, including an empty block when there are no statements. */
    @Override
    public StatementBlockNode visitStatements(JackParser.StatementsContext statementsContext) {
        // Empty grammar rules have no character span and still produce a semantic block.
        if (statementsContext.statement().isEmpty()) {
            StatementBlockNode statementBlockNode = new StatementBlockNode(List.of());
            observation.observeAstNodeCreation(statementBlockNode);
            return statementBlockNode;
        }
        observation.enterJackObservation(JackFragmentType.STATEMENT_BLOCK, statementsContext);
        List<StatementNode> statements =
                statementsContext.statement().stream().map(this::visitStatement).toList();
        StatementBlockNode statementBlockNode = new StatementBlockNode(statements);
        observation.finishJackObservationWithAstNode(statementBlockNode);
        return statementBlockNode;
    }

    /** Delegates to the visitor method for the concrete statement. */
    @Override
    public StatementNode visitStatement(JackParser.StatementContext statementContext) {
        if (statementContext.letStatement() != null) {
            return visitLetStatement(statementContext.letStatement());
        }
        if (statementContext.ifStatement() != null) {
            return visitIfStatement(statementContext.ifStatement());
        }
        if (statementContext.whileStatement() != null) {
            return visitWhileStatement(statementContext.whileStatement());
        }
        if (statementContext.doStatement() != null) {
            return visitDoStatement(statementContext.doStatement());
        }
        return visitReturnStatement(statementContext.returnStatement());
    }

    /** Builds the assignment target and the expression that provides its value. */
    @Override
    public LetStatementNode visitLetStatement(JackParser.LetStatementContext letStatementContext) {
        observation.enterJackObservation(JackFragmentType.LET_STATEMENT, letStatementContext);
        String variableName = letStatementContext.IDENTIFIER().getText();
        VariableSymbol symbol = currentSubroutineScope.resolveVariable(variableName);

        Token targetStart = letStatementContext.IDENTIFIER().getSymbol();
        Token targetEnd = letStatementContext.RIGHT_BRACKET() == null
                ? targetStart
                : letStatementContext.RIGHT_BRACKET().getSymbol();
        observation.enterJackObservation(JackFragmentType.ASSIGNMENT_TARGET, targetStart, targetEnd);

        // Only array assignments have an index expression before the assigned expression.
        Optional<ExpressionNode> arrayIndex = Optional.empty();
        if (letStatementContext.LEFT_BRACKET() != null) {
            ExpressionNode indexExpression = visitExpression(letStatementContext.expression(0));
            arrayIndex = Optional.of(indexExpression);
        }
        AssignmentTargetNode target = new AssignmentTargetNode(symbol, arrayIndex);
        observation.finishJackObservationWithAstNode(target);

        // The final expression is the assigned value for both variable and array assignments.
        int assignedExpressionIndex = letStatementContext.expression().size() - 1;
        JackParser.ExpressionContext assignedExpressionContext =
                letStatementContext.expression(assignedExpressionIndex);
        ExpressionNode assignedExpression = visitExpression(assignedExpressionContext);

        LetStatementNode letStatementNode = new LetStatementNode(target, assignedExpression);
        observation.finishJackObservationWithAstNode(letStatementNode);
        return letStatementNode;
    }

    /** Builds the condition and branches. Leaves the else branch absent when none was written. */
    @Override
    public IfStatementNode visitIfStatement(JackParser.IfStatementContext ifStatementContext) {
        observation.enterJackObservation(JackFragmentType.IF_STATEMENT, ifStatementContext);
        ExpressionNode condition = visitExpression(ifStatementContext.expression());
        StatementBlockNode thenBlock = visitStatements(ifStatementContext.statements(0));

        // Preserve an absent else branch instead of creating an empty block.
        Optional<StatementBlockNode> elseBlock = Optional.empty();
        if (ifStatementContext.ELSE() != null) {
            StatementBlockNode elseStatements = visitStatements(ifStatementContext.statements(1));
            elseBlock = Optional.of(elseStatements);
        }

        IfStatementNode ifStatementNode = new IfStatementNode(condition, thenBlock, elseBlock);
        observation.finishJackObservationWithAstNode(ifStatementNode);
        return ifStatementNode;
    }

    /** Builds the loop condition and body. */
    @Override
    public WhileStatementNode visitWhileStatement(JackParser.WhileStatementContext whileStatementContext) {
        observation.enterJackObservation(JackFragmentType.WHILE_STATEMENT, whileStatementContext);
        ExpressionNode condition = visitExpression(whileStatementContext.expression());
        StatementBlockNode body = visitStatements(whileStatementContext.statements());
        WhileStatementNode whileStatementNode = new WhileStatementNode(condition, body);
        observation.finishJackObservationWithAstNode(whileStatementNode);
        return whileStatementNode;
    }

    /** Builds a do statement around the call whose result will be discarded. */
    @Override
    public DoStatementNode visitDoStatement(JackParser.DoStatementContext doStatementContext) {
        observation.enterJackObservation(JackFragmentType.DO_STATEMENT, doStatementContext);
        SubroutineCallNode subroutineCall = visitSubroutineCall(doStatementContext.subroutineCall());
        DoStatementNode doStatementNode = new DoStatementNode(subroutineCall);
        observation.finishJackObservationWithAstNode(doStatementNode);
        return doStatementNode;
    }

    /** Builds a return node with an optional value. VM generation supplies zero for a bare return. */
    @Override
    public ReturnStatementNode visitReturnStatement(JackParser.ReturnStatementContext returnStatementContext) {
        observation.enterJackObservation(JackFragmentType.RETURN_STATEMENT, returnStatementContext);
        if (returnStatementContext.expression() == null) {
            ReturnStatementNode returnStatement = new ReturnStatementNode(Optional.empty());
            observation.finishJackObservationWithAstNode(returnStatement);
            return returnStatement;
        }

        ExpressionNode returnExpression = visitExpression(returnStatementContext.expression());
        ReturnStatementNode returnStatementNode = new ReturnStatementNode(Optional.of(returnExpression));
        observation.finishJackObservationWithAstNode(returnStatementNode);
        return returnStatementNode;
    }

    /** Converts the operator text to an AST operator node. */
    @Override
    public OperatorNode visitBinaryOp(JackParser.BinaryOpContext binaryOperatorContext) {
        observation.enterJackObservation(JackFragmentType.OPERATOR, binaryOperatorContext);
        Operator operator = switch (binaryOperatorContext.getText()) {
            case "+" -> Operator.ADD;
            case "-" -> Operator.SUBTRACT;
            case "*" -> Operator.MULTIPLY;
            case "/" -> Operator.DIVIDE;
            case "&" -> Operator.AND;
            case "|" -> Operator.OR;
            case "<" -> Operator.LESS_THAN;
            case ">" -> Operator.GREATER_THAN;
            case "=" -> Operator.EQUAL;
            default ->
                throw new IllegalStateException("Unexpected binary operator: " + binaryOperatorContext.getText());
        };
        OperatorNode operatorNode = new OperatorNode(operator);
        observation.finishJackObservationWithAstNode(operatorNode);
        return operatorNode;
    }

    /** Builds binary expressions from left to right because Jack operators have equal precedence. */
    @Override
    public ExpressionNode visitExpression(JackParser.ExpressionContext expressionContext) {
        // Single terms have their own source occurrence and do not need a redundant wrapper.
        if (expressionContext.binaryOp().isEmpty()) {
            return (ExpressionNode) visit(expressionContext.term(0));
        }
        int operatorCount = expressionContext.binaryOp().size();
        Token expressionStart = expressionContext.getStart();
        // Open outer ranges first so each left-hand subexpression has its actual parent.
        for (int termIndex = operatorCount; termIndex > 0; termIndex--) {
            Token expressionEnd = expressionContext.term(termIndex).getStop();
            observation.enterJackObservation(JackFragmentType.BINARY_EXPRESSION, expressionStart, expressionEnd);
        }
        ExpressionNode accumulatedExpression = (ExpressionNode) visit(expressionContext.term(0));

        // Build left to right and close the matching source range after each binary node.
        for (int operatorIndex = 0; operatorIndex < operatorCount; operatorIndex++) {
            OperatorNode operator = visitBinaryOp(expressionContext.binaryOp(operatorIndex));
            JackParser.TermContext rightTermContext = expressionContext.term(operatorIndex + 1);
            ExpressionNode rightExpression = (ExpressionNode) visit(rightTermContext);

            // The accumulated tree becomes the left child. For 2 + 3 - 1 this builds ((2 + 3) - 1).
            BinaryExpressionNode binaryExpression =
                    new BinaryExpressionNode(accumulatedExpression, operator, rightExpression);
            observation.finishJackObservationWithAstNode(binaryExpression);
            accumulatedExpression = binaryExpression;
        }

        return accumulatedExpression;
    }

    /** Builds an integer literal node. Semantic analysis has already checked its value range. */
    @Override
    public IntegerLiteralNode visitIntegerTerm(JackParser.IntegerTermContext integerTermContext) {
        observation.enterJackObservation(JackFragmentType.INTEGER_CONSTANT, integerTermContext);
        int literalValue = Integer.parseInt(integerTermContext.getText());
        IntegerLiteralNode integerLiteralNode = new IntegerLiteralNode(literalValue);
        observation.finishJackObservationWithAstNode(integerLiteralNode);
        return integerLiteralNode;
    }

    /** Builds a string literal node after removing the surrounding quotes. */
    @Override
    public StringLiteralNode visitStringTerm(JackParser.StringTermContext stringTermContext) {
        observation.enterJackObservation(JackFragmentType.STRING_CONSTANT, stringTermContext);
        String quoted = stringTermContext.getText();
        String literalValue = quoted.substring(1, quoted.length() - 1);
        StringLiteralNode stringLiteralNode = new StringLiteralNode(literalValue);
        observation.finishJackObservationWithAstNode(stringLiteralNode);
        return stringLiteralNode;
    }

    /** Builds a node for true, false, null or this. */
    @Override
    public KeywordConstantNode visitKeywordTerm(JackParser.KeywordTermContext keywordTermContext) {
        observation.enterJackObservation(JackFragmentType.KEYWORD_CONSTANT, keywordTermContext);
        String constantName = keywordTermContext.getText().toUpperCase(Locale.ROOT);
        KeywordConstant constant = KeywordConstant.valueOf(constantName);
        KeywordConstantNode keywordConstantNode = new KeywordConstantNode(constant);
        observation.finishJackObservationWithAstNode(keywordConstantNode);
        return keywordConstantNode;
    }

    /** Builds a variable reference using its existing symbol. */
    @Override
    public VariableReferenceNode visitVariableTerm(JackParser.VariableTermContext variableTermContext) {
        observation.enterJackObservation(JackFragmentType.VARIABLE_REFERENCE, variableTermContext);
        String variableName = variableTermContext.IDENTIFIER().getText();
        VariableSymbol variableSymbol = currentSubroutineScope.resolveVariable(variableName);
        VariableReferenceNode variableReferenceNode = new VariableReferenceNode(variableSymbol);
        observation.finishJackObservationWithAstNode(variableReferenceNode);
        return variableReferenceNode;
    }

    /** Builds an array access with its variable symbol and index expression. */
    @Override
    public ArrayAccessNode visitArrayTerm(JackParser.ArrayTermContext arrayTermContext) {
        observation.enterJackObservation(JackFragmentType.ARRAY_ACCESS, arrayTermContext);
        String arrayName = arrayTermContext.IDENTIFIER().getText();
        VariableSymbol arraySymbol = currentSubroutineScope.resolveVariable(arrayName);
        ExpressionNode indexExpression = visitExpression(arrayTermContext.expression());
        ArrayAccessNode arrayAccessNode = new ArrayAccessNode(arraySymbol, indexExpression);
        observation.finishJackObservationWithAstNode(arrayAccessNode);
        return arrayAccessNode;
    }

    /** Visits the enclosed expression. Parentheses change grouping but do not create another node. */
    @Override
    public ExpressionNode visitParenthesizedTerm(JackParser.ParenthesizedTermContext parenthesizedTermContext) {
        return visitExpression(parenthesizedTermContext.expression());
    }

    /** Builds a unary expression with its operator and operand. */
    @Override
    public UnaryExpressionNode visitUnaryTerm(JackParser.UnaryTermContext unaryTermContext) {
        observation.enterJackObservation(JackFragmentType.UNARY_EXPRESSION, unaryTermContext);
        Operator operator = unaryTermContext.unaryOp().MINUS() != null ? Operator.NEGATE : Operator.NOT;
        observation.enterJackObservation(JackFragmentType.OPERATOR, unaryTermContext.unaryOp());
        OperatorNode operatorNode = new OperatorNode(operator);
        observation.finishJackObservationWithAstNode(operatorNode);
        ExpressionNode operand = (ExpressionNode) visit(unaryTermContext.term());
        UnaryExpressionNode unaryExpressionNode = new UnaryExpressionNode(operatorNode, operand);
        observation.finishJackObservationWithAstNode(unaryExpressionNode);
        return unaryExpressionNode;
    }

    /** Visits the call directly because it already returns an expression node. */
    @Override
    public SubroutineCallNode visitCallTerm(JackParser.CallTermContext callTermContext) {
        return visitSubroutineCall(callTermContext.subroutineCall());
    }

    /** Builds a call with its target symbol, optional receiver and explicit arguments. */
    @Override
    public SubroutineCallNode visitSubroutineCall(JackParser.SubroutineCallContext subroutineCallContext) {
        observation.enterJackObservation(JackFragmentType.SUBROUTINE_CALL, subroutineCallContext);
        String targetClass = className;
        Optional<ExpressionNode> receiver = Optional.empty();
        // Without a qualifier, the call uses the current object as its implicit receiver.
        if (subroutineCallContext.DOT() == null) {
            KeywordConstantNode implicitReceiver = new KeywordConstantNode(KeywordConstant.THIS);
            // Implicit this has an AST node but no written JACK token to associate with it.
            observation.observeAstNodeCreation(implicitReceiver);
            receiver = Optional.of(implicitReceiver);
        } else {
            String qualifier = subroutineCallContext.IDENTIFIER(0).getText();
            VariableSymbol receiverVariable = currentSubroutineScope.resolveVariable(qualifier);
            // A variable supplies its object type. Otherwise, the qualifier names the class directly.
            targetClass = receiverVariable == null
                    ? qualifier
                    : receiverVariable.type().name();
            // Only an object variable becomes a receiver node with its own JACK source fragment.
            if (receiverVariable != null) {
                Token receiverToken = subroutineCallContext.IDENTIFIER(0).getSymbol();
                observation.enterJackObservation(JackFragmentType.VARIABLE_REFERENCE, receiverToken, receiverToken);
                VariableReferenceNode explicitReceiver = new VariableReferenceNode(receiverVariable);
                observation.finishJackObservationWithAstNode(explicitReceiver);
                receiver = Optional.of(explicitReceiver);
            }
        }

        // The final identifier names the subroutine, with or without a preceding qualifier.
        int subroutineNameIndex = subroutineCallContext.IDENTIFIER().size() - 1;
        String name = subroutineCallContext.IDENTIFIER(subroutineNameIndex).getText();

        // Explicit arguments stay separate from the receiver used for a method call.
        List<ExpressionNode> arguments = subroutineCallContext.expressionList().expression().stream()
                .map(this::visitExpression)
                .toList();

        String qualifiedName = targetClass + "." + name;
        SubroutineSymbol targetSubroutine = symbolTable.resolveSubroutine(qualifiedName);
        SubroutineCallNode subroutineCallNode = new SubroutineCallNode(targetSubroutine, receiver, arguments);
        observation.finishJackObservationWithAstNode(subroutineCallNode);
        return subroutineCallNode;
    }
}
