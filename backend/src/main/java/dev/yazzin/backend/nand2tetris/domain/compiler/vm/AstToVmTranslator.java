package dev.yazzin.backend.nand2tetris.domain.compiler.vm;

import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.*;
import dev.yazzin.backend.nand2tetris.domain.model.jack.symbol.VariableKind;
import dev.yazzin.backend.nand2tetris.domain.model.jack.symbol.VariableSymbol;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmArithmeticCommand;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmInstruction;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmInstruction.*;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmModule;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmSegment;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import java.util.ArrayList;
import java.util.IdentityHashMap;
import java.util.List;
import java.util.Map;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;

/** Translates one class AST to VM instructions and reports the AST node behind each instruction. */
@RequiredArgsConstructor(access = AccessLevel.PACKAGE)
final class AstToVmTranslator {
    private final ClassNode classNodeToTranslate;
    private final LabelCounter labelCounter;
    private final CompilationObserver observer;
    private final List<VmInstruction> instructions = new ArrayList<>();
    private final Map<VariableSymbol, Integer> vmIndexesBySymbol = new IdentityHashMap<>();

    /** Translates the class subroutines into one VM module named after the class. */
    VmModule translate() {
        assignVmIndexes(classNodeToTranslate.classDeclarations(), VariableKind.STATIC);
        classNodeToTranslate.subroutines().forEach(this::emitSubroutine);
        observer.vmNodeTranslationCompleted(classNodeToTranslate.name(), classNodeToTranslate);
        return new VmModule(classNodeToTranslate.name(), instructions);
    }

    /**
     * Writes the function declaration, sets up the object pointer when needed and translates the
     * body.
     */
    private void emitSubroutine(SubroutineNode subroutine) {
        // Declare the function and its local variable count.
        String functionName = subroutine.subroutineSymbol().qualifiedName();
        assignVmIndexes(subroutine.localDeclarations(), VariableKind.LOCAL);
        Function functionDeclaration =
                new Function(functionName, subroutine.localDeclarations().size());
        emit(functionDeclaration, subroutine);

        // Set up the object pointer for constructors and methods.
        switch (subroutine.subroutineSymbol().kind()) {
            case CONSTRUCTOR -> emitObjectAllocation(subroutine);
            case METHOD -> {
                Push receiverArgument = new Push(VmSegment.ARGUMENT, 0);
                emit(receiverArgument, subroutine);
                Pop objectPointer = new Pop(VmSegment.POINTER, 0);
                emit(objectPointer, subroutine);
            }
            case FUNCTION -> {}
        }

        // Translate the body and report the completed subroutine.
        emitStatements(subroutine.body());
        observer.vmNodeTranslationCompleted(classNodeToTranslate.name(), subroutine);
    }

    /** Numbers one class's statics or one subroutine's locals in declaration order. */
    private void assignVmIndexes(List<VariableDeclarationNode> declarations, VariableKind kind) {
        int nextIndex = 0;
        for (VariableDeclarationNode declaration : declarations) {
            VariableSymbol variable = declaration.variableSymbol();
            if (variable.kind() == kind) {
                vmIndexesBySymbol.put(variable, nextIndex++);
            }
        }
    }

    /**
     * Emits VM code that allocates object memory and sets the this pointer.
     * Even a class without fields needs one word for a distinct object address.
     */
    private void emitObjectAllocation(SubroutineNode subroutine) {
        // Calculate the object size from its instance fields, with a minimum of one word.
        int fieldCount = (int) classNodeToTranslate.classDeclarations().stream()
                .filter(declaration -> declaration.variableSymbol().kind() == VariableKind.FIELD)
                .count();
        int allocationWords = Math.max(1, fieldCount);

        // Emit VM code for allocating the object and setting the this pointer.
        Push allocationSize = new Push(VmSegment.CONSTANT, allocationWords);
        emit(allocationSize, subroutine);
        Call allocateObject = new Call("Memory.alloc", 1);
        emit(allocateObject, subroutine);
        Pop objectPointer = new Pop(VmSegment.POINTER, 0);
        emit(objectPointer, subroutine);
    }

    /** Translates the statements in order and reports completion of their enclosing AST block. */
    private void emitStatements(StatementBlockNode block) {
        block.statements().forEach(this::emitStatement);
        observer.vmNodeTranslationCompleted(classNodeToTranslate.name(), block);
    }

    /** Translates a statement and reports completion after all of its instructions are emitted. */
    private void emitStatement(StatementNode statement) {
        switch (statement) {
            case LetStatementNode assignment -> emitAssignment(assignment);
            case ReturnStatementNode returned -> emitReturn(returned);
            case IfStatementNode conditional -> emitIf(conditional);
            case WhileStatementNode loop -> emitWhile(loop);
            case DoStatementNode discardedCall -> {
                emitExpression(discardedCall.call());
                Pop discardResult = new Pop(VmSegment.TEMP, 0);
                emit(discardResult, discardedCall);
            }
        }
        observer.vmNodeTranslationCompleted(classNodeToTranslate.name(), statement);
    }

    /**
     * Emits VM code that evaluates the assigned value and writes it to the target.
     * Array assignments keep the target address on the stack while evaluating the value.
     */
    private void emitAssignment(LetStatementNode assignment) {
        AssignmentTargetNode target = assignment.target();
        if (target.arrayIndex().isPresent()) {
            // Keep the target address on the stack while evaluating the assigned value.
            emitArrayAddress(target.variableSymbol(), target.arrayIndex().orElseThrow(), target);
            emitExpression(assignment.assignedExpression());

            // Save the value, set the array pointer and write the selected element.
            Pop saveValue = new Pop(VmSegment.TEMP, 0);
            emit(saveValue, target);
            Pop arrayPointer = new Pop(VmSegment.POINTER, 1);
            emit(arrayPointer, target);
            Push restoreValue = new Push(VmSegment.TEMP, 0);
            emit(restoreValue, target);
            Pop writeElement = new Pop(VmSegment.THAT, 0);
            emit(writeElement, target);

            // Complete the target after both its address calculation and write are emitted.
            observer.vmNodeTranslationCompleted(classNodeToTranslate.name(), target);
            return;
        }

        // Write a plain variable directly to its declared segment and index.
        emitExpression(assignment.assignedExpression());
        VariableSymbol variable = target.variableSymbol();
        VmSegment segment = segmentFor(variable);
        Pop writeVariable = new Pop(segment, variableVmIndex(variable));
        emit(writeVariable, target);
        observer.vmNodeTranslationCompleted(classNodeToTranslate.name(), target);
    }

    /**
     * Writes the return value and return instruction. A bare return uses zero as its VM return value.
     */
    private void emitReturn(ReturnStatementNode returned) {
        if (returned.returnExpression().isPresent()) {
            emitExpression(returned.returnExpression().orElseThrow());
        } else {
            Push zeroValue = new Push(VmSegment.CONSTANT, 0);
            emit(zeroValue, returned);
        }
        Return returnInstruction = new Return();
        emit(returnInstruction, returned);
    }

    /** Writes branches for if and else. Each branch label is unique within the program. */
    private void emitIf(IfStatementNode conditional) {
        // Assign unique labels to the branches and their common end.
        int labelIndex = labelCounter.takeNextIndex();
        String thenLabel = "IF_TRUE_" + labelIndex;
        String elseLabel = "IF_FALSE_" + labelIndex;
        String endLabel = "IF_END_" + labelIndex;

        // Evaluate the condition and jump to the matching branch.
        emitExpression(conditional.condition());
        IfGoto branchToThen = new IfGoto(thenLabel);
        emit(branchToThen, conditional);
        Goto branchToElse = new Goto(elseLabel);
        emit(branchToElse, conditional);

        // Translate the then branch at its entry label.
        Label thenMarker = new Label(thenLabel);
        emit(thenMarker, conditional);
        emitStatements(conditional.thenBlock());

        // When an else branch exists, skip it after the then branch and join both paths at the end.
        if (conditional.elseBlock().isPresent()) {
            Goto branchToEnd = new Goto(endLabel);
            emit(branchToEnd, conditional);
            Label elseMarker = new Label(elseLabel);
            emit(elseMarker, conditional);
            emitStatements(conditional.elseBlock().orElseThrow());
            Label endMarker = new Label(endLabel);
            emit(endMarker, conditional);
            return;
        }

        // Without an else body, the false branch continues after the conditional.
        Label elseMarker = new Label(elseLabel);
        emit(elseMarker, conditional);
    }

    /** Writes a loop that checks its condition before each iteration. */
    private void emitWhile(WhileStatementNode loop) {
        // Assign unique labels to the condition, body and loop exit.
        int labelIndex = labelCounter.takeNextIndex();
        String testLabel = "WHILE_TEST_" + labelIndex;
        String bodyLabel = "WHILE_BODY_" + labelIndex;
        String endLabel = "WHILE_END_" + labelIndex;

        // Test the condition and either enter the body or leave the loop.
        Label testMarker = new Label(testLabel);
        emit(testMarker, loop);
        emitExpression(loop.condition());
        IfGoto branchToBody = new IfGoto(bodyLabel);
        emit(branchToBody, loop);
        Goto branchToEnd = new Goto(endLabel);
        emit(branchToEnd, loop);

        // Translate the body and jump back to the condition for the next iteration.
        Label bodyMarker = new Label(bodyLabel);
        emit(bodyMarker, loop);
        emitStatements(loop.body());
        Goto branchToTest = new Goto(testLabel);
        emit(branchToTest, loop);

        // Mark where execution continues after the loop.
        Label endMarker = new Label(endLabel);
        emit(endMarker, loop);
    }

    /** Writes an expression that leaves one value on the stack and reports its completed translation. */
    private void emitExpression(ExpressionNode expression) {
        emitExpressionInstructions(expression);
        observer.vmNodeTranslationCompleted(classNodeToTranslate.name(), expression);
    }

    /** Emits an expression's VM instructions and recursively translates its operands. */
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
                emit(arrayPointer, array);
                Push readElement = new Push(VmSegment.THAT, 0);
                emit(readElement, array);
            }
        }
    }

    /** Emits VM code that leaves the array's base address plus its index on the stack. */
    private void emitArrayAddress(VariableSymbol variable, ExpressionNode index, AstNode cause) {
        emitVariableRead(variable, cause);
        emitExpression(index);
        Arithmetic addOffset = new Arithmetic(VmArithmeticCommand.ADD);
        emit(addOffset, cause);
    }

    /** Emits a push from the variable's VM slot, including reads of array base addresses. */
    private void emitVariableRead(VariableSymbol variable, AstNode cause) {
        VmSegment segment = segmentFor(variable);
        Push readVariable = new Push(segment, variableVmIndex(variable));
        emit(readVariable, cause);
    }

    /** Uses compact slots for locals and statics while preserving field and argument positions. */
    private int variableVmIndex(VariableSymbol variableSymbol) {
        return switch (variableSymbol.kind()) {
            case LOCAL, STATIC -> vmIndexesBySymbol.get(variableSymbol);
            case FIELD, ARGUMENT -> variableSymbol.index();
        };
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

    /** Emits String.new and String.appendChar calls that construct the string literal at runtime. */
    private void emitString(StringLiteralNode literal) {
        // Emit the allocation call with room for all characters in the literal.
        String value = literal.literalValue();
        emitWord(value.length(), literal);
        Call allocateString = new Call("String.new", 1);
        emit(allocateString, literal);

        // Emit character append calls that keep the string reference on the stack.
        for (int index = 0; index < value.length(); index++) {
            emitWord(value.charAt(index), literal);
            Call appendCharacter = new Call("String.appendChar", 2);
            emit(appendCharacter, literal);
        }
    }

    /** Emits instructions that push the low 16 bits of a value, using bitwise NOT above the push constant limit. */
    private void emitWord(int value, AstNode cause) {
        // Write the word directly when push constant supports its value.
        int unsignedWord = value & 0xffff;
        if (unsignedWord <= 32767) {
            Push wordValue = new Push(VmSegment.CONSTANT, unsignedWord);
            emit(wordValue, cause);
            return;
        }

        // Build larger words by pushing their supported complement and inverting the bits.
        Push complementValue = new Push(VmSegment.CONSTANT, 0xffff - unsignedWord);
        emit(complementValue, cause);
        Arithmetic bitwiseComplement = new Arithmetic(VmArithmeticCommand.NOT);
        emit(bitwiseComplement, cause);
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
        observer.vmNodeTranslationCompleted(classNodeToTranslate.name(), operator);
    }

    /** Adds a VM instruction and reports its module and source AST node. */
    private void emit(VmInstruction instruction, AstNode cause) {
        instructions.add(instruction);
        observer.vmInstructionEmitted(classNodeToTranslate.name(), instruction, cause);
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
