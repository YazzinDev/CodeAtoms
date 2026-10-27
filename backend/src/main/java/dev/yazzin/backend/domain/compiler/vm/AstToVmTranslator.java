package dev.yazzin.backend.domain.compiler.vm;

import dev.yazzin.backend.domain.model.compiler.ast.nodes.*;
import dev.yazzin.backend.domain.model.compiler.symbol.VariableKind;
import dev.yazzin.backend.domain.model.compiler.symbol.VariableSymbol;
import dev.yazzin.backend.domain.model.compiler.vm.VmArithmeticCommand;
import dev.yazzin.backend.domain.model.compiler.vm.VmInstruction;
import dev.yazzin.backend.domain.model.compiler.vm.VmInstruction.*;
import dev.yazzin.backend.domain.model.compiler.vm.VmModule;
import dev.yazzin.backend.domain.model.compiler.vm.VmSegment;
import dev.yazzin.backend.domain.observation.compiler.CompilationObserver;
import dev.yazzin.backend.domain.observation.compiler.VmInstructionRange;
import java.util.ArrayList;
import java.util.List;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;

/** Translates one class AST to VM instructions and reports the AST node behind each instruction. */
@RequiredArgsConstructor(access = AccessLevel.PACKAGE)
final class AstToVmTranslator {
    private final ClassNode classNode;
    private final LabelCounter labelCounter;
    private final CompilationObserver observer;
    private final List<VmInstruction> instructions = new ArrayList<>();

    /** Translates the class subroutines into one VM module named after the class. */
    VmModule translate() {
        classNode.subroutines().forEach(this::emitSubroutine);
        return new VmModule(classNode.name(), instructions);
    }

    /**
     * Writes the function declaration, sets up the object pointer when needed and translates the
     * body.
     */
    private void emitSubroutine(SubroutineNode subroutine) {
        int startIndex = instructions.size();
        String functionName = subroutine.subroutineSymbol().qualifiedName();
        int localCount = subroutine.localDeclarations().size();
        Function functionDeclaration = new Function(functionName, localCount);
        emit(functionDeclaration, subroutine);
        switch (subroutine.subroutineSymbol().kind()) {
            case CONSTRUCTOR -> emitObjectAllocation(subroutine);
            case METHOD -> {
                Push receiverArgument = new Push(VmSegment.ARGUMENT, 0);
                emitSynthetic(receiverArgument, subroutine);
                Pop objectPointer = new Pop(VmSegment.POINTER, 0);
                emitSynthetic(objectPointer, subroutine);
            }
            case FUNCTION -> {}
        }
        emitStatements(subroutine.body());
        observeBlock(subroutine, startIndex);
    }

    /**
     * Allocates object memory. Even a class without fields needs one word for a distinct object
     * address.
     */
    private void emitObjectAllocation(SubroutineNode subroutine) {
        int fieldCount = (int) classNode.classDeclarations().stream()
                .filter(declaration -> declaration.variableSymbol().kind() == VariableKind.FIELD)
                .count();
        int allocationWords = Math.max(1, fieldCount);
        Push allocationSize = new Push(VmSegment.CONSTANT, allocationWords);
        emitSynthetic(allocationSize, subroutine);
        Call allocateObject = new Call("Memory.alloc", 1);
        emitSynthetic(allocateObject, subroutine);
        Pop objectPointer = new Pop(VmSegment.POINTER, 0);
        emitSynthetic(objectPointer, subroutine);
    }

    /** Translates the statements in order and reports their combined VM block. */
    private void emitStatements(StatementBlockNode block) {
        int startIndex = instructions.size();
        block.statements().forEach(this::emitStatement);
        observeBlock(block, startIndex);
    }

    /** Translates a statement and reports the VM block it produced. */
    private void emitStatement(StatementNode statement) {
        int startIndex = instructions.size();
        switch (statement) {
            case LetStatementNode assignment -> emitAssignment(assignment);
            case ReturnStatementNode returned -> emitReturn(returned);
            case IfStatementNode conditional -> emitIf(conditional);
            case WhileStatementNode loop -> emitWhile(loop);
            case DoStatementNode discardedCall -> {
                emitExpression(discardedCall.call());
                Pop discardResult = new Pop(VmSegment.TEMP, 0);
                emitSynthetic(discardResult, discardedCall);
            }
        }
        observeBlock(statement, startIndex);
    }

    /**
     * Writes the assigned value. Array assignments keep the address on the stack while calculating
     * the value.
     */
    private void emitAssignment(LetStatementNode assignment) {
        AssignmentTargetNode target = assignment.target();
        if (target.arrayIndex().isPresent()) {
            emitArrayAddress(target.variableSymbol(), target.arrayIndex().orElseThrow(), target);
            emitExpression(assignment.assignedExpression());
            Pop saveValue = new Pop(VmSegment.TEMP, 0);
            emitSynthetic(saveValue, target);
            Pop arrayPointer = new Pop(VmSegment.POINTER, 1);
            emitSynthetic(arrayPointer, target);
            Push restoreValue = new Push(VmSegment.TEMP, 0);
            emitSynthetic(restoreValue, target);
            Pop writeElement = new Pop(VmSegment.THAT, 0);
            emit(writeElement, target);
            return;
        }
        emitExpression(assignment.assignedExpression());
        VariableSymbol variable = target.variableSymbol();
        VmSegment segment = segmentFor(variable);
        Pop writeVariable = new Pop(segment, variable.index());
        emit(writeVariable, target);
    }

    /**
     * Writes the return value and return instruction. A bare return uses zero as its VM return value.
     */
    private void emitReturn(ReturnStatementNode returned) {
        if (returned.returnExpression().isPresent()) {
            emitExpression(returned.returnExpression().orElseThrow());
        } else {
            Push zeroValue = new Push(VmSegment.CONSTANT, 0);
            emitSynthetic(zeroValue, returned);
        }
        Return returnInstruction = new Return();
        emit(returnInstruction, returned);
    }

    /** Writes branches for if and else. Each branch label is unique within the program. */
    private void emitIf(IfStatementNode conditional) {
        int labelIndex = labelCounter.takeNextIndex();
        String thenLabel = "IF_TRUE_" + labelIndex;
        String elseLabel = "IF_FALSE_" + labelIndex;
        String endLabel = "IF_END_" + labelIndex;
        emitExpression(conditional.condition());
        IfGoto branchToThen = new IfGoto(thenLabel);
        emitContextual(branchToThen);
        Goto branchToElse = new Goto(elseLabel);
        emitContextual(branchToElse);
        Label thenMarker = new Label(thenLabel);
        emitContextual(thenMarker);
        emitStatements(conditional.thenBlock());
        if (conditional.elseBlock().isPresent()) {
            Goto branchToEnd = new Goto(endLabel);
            emitContextual(branchToEnd);
            Label elseMarker = new Label(elseLabel);
            emitContextual(elseMarker);
            emitStatements(conditional.elseBlock().orElseThrow());
            Label endMarker = new Label(endLabel);
            emitContextual(endMarker);
            return;
        }
        Label elseMarker = new Label(elseLabel);
        emitContextual(elseMarker);
    }

    /** Writes a loop that checks its condition before each iteration. */
    private void emitWhile(WhileStatementNode loop) {
        int labelIndex = labelCounter.takeNextIndex();
        String testLabel = "WHILE_TEST_" + labelIndex;
        String bodyLabel = "WHILE_BODY_" + labelIndex;
        String endLabel = "WHILE_END_" + labelIndex;
        Label testMarker = new Label(testLabel);
        emitContextual(testMarker);
        emitExpression(loop.condition());
        IfGoto branchToBody = new IfGoto(bodyLabel);
        emitContextual(branchToBody);
        Goto branchToEnd = new Goto(endLabel);
        emitContextual(branchToEnd);
        Label bodyMarker = new Label(bodyLabel);
        emitContextual(bodyMarker);
        emitStatements(loop.body());
        Goto branchToTest = new Goto(testLabel);
        emitContextual(branchToTest);
        Label endMarker = new Label(endLabel);
        emitContextual(endMarker);
    }

    /**
     * Writes an expression that leaves one value on the stack. Reports a block if it needs multiple
     * instructions.
     */
    private void emitExpression(ExpressionNode expression) {
        int startIndex = instructions.size();
        emitExpressionInstructions(expression);
        // A single instruction already represents its expression without a redundant VM block.
        if (instructions.size() - startIndex > 1) {
            observeBlock(expression, startIndex);
        }
    }

    /** Chooses the VM instructions for the given expression node. */
    private void emitExpressionInstructions(ExpressionNode expression) {
        switch (expression) {
            case IntegerLiteralNode literal -> {
                Push literalValue = new Push(VmSegment.CONSTANT, literal.literalValue());
                emit(literalValue, literal);
            }
            case VariableReferenceNode reference -> emitVariableRead(reference.variableSymbol(), reference);
            case BinaryExpressionNode binary -> {
                emitExpression(binary.left());
                emitExpression(binary.right());
                emitOperator(binary.operator());
            }
            case UnaryExpressionNode unary -> {
                emitExpression(unary.operand());
                emitOperator(unary.operator());
            }
            case SubroutineCallNode call -> emitCall(call);
            case StringLiteralNode literal -> emitString(literal);
            case KeywordConstantNode keyword -> emitKeyword(keyword);
            case ArrayAccessNode array -> {
                emitArrayAddress(array.variableSymbol(), array.indexExpression(), array);
                Pop arrayPointer = new Pop(VmSegment.POINTER, 1);
                emitSynthetic(arrayPointer, array);
                Push readElement = new Push(VmSegment.THAT, 0);
                emit(readElement, array);
            }
        }
    }

    /** Calculates the array address as the base address plus the index. */
    private void emitArrayAddress(VariableSymbol variable, ExpressionNode index, AstNode cause) {
        emitVariableRead(variable, cause);
        emitExpression(index);
        Arithmetic addOffset = new Arithmetic(VmArithmeticCommand.ADD);
        emitSynthetic(addOffset, cause);
    }

    /** Reads a variable from the VM segment and index stored in its symbol. */
    private void emitVariableRead(VariableSymbol variable, AstNode cause) {
        VmSegment segment = segmentFor(variable);
        Push readVariable = new Push(segment, variable.index());
        emit(readVariable, cause);
    }

    /** Pushes the receiver and arguments, then writes the call instruction. */
    private void emitCall(SubroutineCallNode call) {
        call.receiver().ifPresent(this::emitExpression);
        call.arguments().forEach(this::emitExpression);
        int argumentCount = call.arguments().size() + (call.receiver().isPresent() ? 1 : 0);
        String functionName = call.targetSubroutine().qualifiedName();
        Call callInstruction = new Call(functionName, argumentCount);
        emit(callInstruction, call);
    }

    /** Creates a string with String.new and adds each character with String.appendChar. */
    private void emitString(StringLiteralNode literal) {
        String value = literal.literalValue();
        emitWord(value.length(), literal);
        Call allocateString = new Call("String.new", 1);
        emitSynthetic(allocateString, literal);
        for (int index = 0; index < value.length(); index++) {
            emitWord(value.charAt(index), literal);
            Call appendCharacter = new Call("String.appendChar", 2);
            emitSynthetic(appendCharacter, literal);
        }
    }

    /** Pushes a 16-bit value. Uses bitwise NOT when the value is too large for push constant. */
    private void emitWord(int value, AstNode cause) {
        int unsignedWord = value & 0xffff;
        if (unsignedWord <= 32767) {
            Push wordValue = new Push(VmSegment.CONSTANT, unsignedWord);
            emitSynthetic(wordValue, cause);
            return;
        }
        Push complementValue = new Push(VmSegment.CONSTANT, 0xffff - unsignedWord);
        emitSynthetic(complementValue, cause);
        Arithmetic bitwiseComplement = new Arithmetic(VmArithmeticCommand.NOT);
        emitSynthetic(bitwiseComplement, cause);
    }

    /** Translates false and null to zero, true to all set bits and this to pointer zero. */
    private void emitKeyword(KeywordConstantNode keyword) {
        switch (keyword.constant()) {
            case FALSE, NULL -> {
                Push zeroValue = new Push(VmSegment.CONSTANT, 0);
                emit(zeroValue, keyword);
            }
            case TRUE -> {
                Push zeroValue = new Push(VmSegment.CONSTANT, 0);
                emit(zeroValue, keyword);
                Arithmetic bitwiseComplement = new Arithmetic(VmArithmeticCommand.NOT);
                emit(bitwiseComplement, keyword);
            }
            case THIS -> {
                Push receiverValue = new Push(VmSegment.POINTER, 0);
                emit(receiverValue, keyword);
            }
        }
    }

    /** Translates an operator to a VM instruction or a Math library call. */
    private void emitOperator(OperatorNode operator) {
        VmInstruction instruction = switch (operator.operator()) {
            case ADD -> new Arithmetic(VmArithmeticCommand.ADD);
            case SUBTRACT -> new Arithmetic(VmArithmeticCommand.SUB);
            case MULTIPLY -> new Call("Math.multiply", 2);
            case DIVIDE -> new Call("Math.divide", 2);
            case AND -> new Arithmetic(VmArithmeticCommand.AND);
            case OR -> new Arithmetic(VmArithmeticCommand.OR);
            case LESS_THAN -> new Arithmetic(VmArithmeticCommand.LT);
            case GREATER_THAN -> new Arithmetic(VmArithmeticCommand.GT);
            case EQUAL -> new Arithmetic(VmArithmeticCommand.EQ);
            case NEGATE -> new Arithmetic(VmArithmeticCommand.NEG);
            case NOT -> new Arithmetic(VmArithmeticCommand.NOT);
        };
        emit(instruction, operator);
    }

    /** Adds a VM instruction and reports its module and source AST node for MAPS_TO. */
    private void emit(VmInstruction instruction, AstNode cause) {
        instructions.add(instruction);
        observer.vmInstructionEmitted(classNode.name(), instruction, cause);
    }

    /** Maps a helper instruction directly when it represents part of the AST operation. */
    private void emitSynthetic(VmInstruction instruction, AstNode cause) {
        emit(instruction, cause);
    }

    /** Adds structural control flow whose source context comes from its containing VM block. */
    private void emitContextual(VmInstruction instruction) {
        instructions.add(instruction);
        observer.vmInstructionEmittedWithoutAstMapping(classNode.name(), instruction);
    }

    /** Reports the instructions generated for an AST node. Empty ranges do not create VM blocks. */
    private void observeBlock(AstNode cause, int startIndex) {
        if (instructions.size() > startIndex) {
            VmInstructionRange range = new VmInstructionRange(classNode.name(), startIndex, instructions.size());
            observer.vmBlockEmitted(cause, range);
        }
    }

    /** Selects the VM memory segment from the variable storage kind. */
    private VmSegment segmentFor(VariableSymbol variable) {
        return switch (variable.kind()) {
            case STATIC -> VmSegment.STATIC;
            case FIELD -> VmSegment.THIS;
            case ARGUMENT -> VmSegment.ARGUMENT;
            case LOCAL -> VmSegment.LOCAL;
        };
    }
}
