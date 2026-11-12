package dev.yazzin.backend.pascal.domain.service.trace;

import static dev.yazzin.backend.pascal.domain.service.trace.PascalTraceAssert.assertThatPascalTrace;
import static dev.yazzin.backend.pascal.support.PascalTraceTestFactory.collectedCompilation;
import static dev.yazzin.backend.pascal.support.PascalTraceTestFactory.traceAssemblyService;
import static dev.yazzin.backend.support.source.CompilerTextFixtures.readLfText;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;

import dev.yazzin.backend.pascal.domain.model.fragment.JasminFragmentType;
import dev.yazzin.backend.pascal.domain.model.fragment.PascalFragmentType;
import dev.yazzin.backend.pascal.domain.observation.trace.CollectedPascalCompilation;
import dev.yazzin.backend.pascal.domain.observation.trace.PascalCompilationObservations;
import dev.yazzin.backend.pascal.domain.observation.trace.PascalTextFragment;
import dev.yazzin.backend.pascal.domain.observation.trace.PascalTreeFragment;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.shared.domain.model.trace.CompilationTrace;
import dev.yazzin.backend.shared.domain.model.trace.representation.content.TextRange;
import dev.yazzin.backend.shared.domain.service.trace.CompilationTraceValidationService;
import java.util.stream.Stream;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;

@DisplayName("Pascal trace assembly with the Stups compiler")
class PascalTraceAssemblyServiceTest {
    @Test
    @DisplayName("A statement including its separator maps through the parse tree to the same Jasmin block")
    void mapsStatementIncludingSeparatorToJasmin() {
        // Arrange
        String sourceCode = "program hello; begin writeln(1); end.";
        int statementStart = sourceCode.indexOf("writeln");

        // Act
        CompilationTrace trace = assembleTrace(sourceCode);

        // Assert
        assertThatPascalTrace(trace)
                .hasMappedJasminText(
                        PascalFragmentType.PASCAL_WRITELN_STATEMENT,
                        new TextRange(statementStart, statementStart + "writeln(1);".length() - 1),
                        JasminFragmentType.JASMIN_WRITELN_BLOCK,
                        "getstatic java/lang/System/out Ljava/io/PrintStream;\n    ldc 1\n    invokevirtual java/io/PrintStream/println(I)V");
    }

    @Test
    @DisplayName("Trace assembly uses the collected fragments and relations in representation order")
    void projectsCollectedFragmentsAndRelations() {
        // Arrange
        SourceDocument sourceDocument = new SourceDocument("hello.pas", "program hello; begin writeln(1) end.");
        CollectedPascalCompilation collectedCompilation = collectedCompilation(sourceDocument);
        PascalCompilationObservations observations = collectedCompilation.observations();

        // Act
        CompilationTrace trace = traceAssemblyService().assemble(collectedCompilation);

        // Assert
        assertThat(trace.representations())
                .extracting(representation -> representation.fragments())
                .containsExactly(
                        observations.sourceFragments().stream()
                                .map(PascalTextFragment::fragment)
                                .toList(),
                        observations.treeFragments().stream()
                                .map(PascalTreeFragment::fragment)
                                .toList(),
                        observations.jasminFragments().stream()
                                .map(PascalTextFragment::fragment)
                                .toList());
        assertThat(trace.relations()).containsExactlyElementsOf(observations.relations());
    }

    @Test
    @DisplayName("A complete Pascal program with nested control flow produces a valid fragment graph")
    void assemblesValidControlFlowTrace() {
        // Arrange
        String sourceCode = readLfText("/pascal/stups/test44_large_program/test44_large_program.pas");
        SourceDocument sourceDocument = new SourceDocument("control.pas", sourceCode);
        CollectedPascalCompilation collectedCompilation = collectedCompilation(sourceDocument);

        // Act
        CompilationTrace trace = traceAssemblyService().assemble(collectedCompilation);

        // Assert
        assertThatCode(() -> new CompilationTraceValidationService().validate(trace))
                .doesNotThrowAnyException();
    }

    @Test
    @DisplayName("Pascal source constructs map to parse-tree nodes using UTF-16 source offsets")
    void mapsSourceConstructAfterSupplementaryCharacter() {
        // Arrange
        String sourceCode = "{\uD801\uDC00}\r\nprogram hello; begin writeln('Hi'); end.";
        int literalStart = sourceCode.indexOf("'Hi'");

        // Act
        CompilationTrace trace = assembleTrace(sourceCode);

        // Assert
        assertThatPascalTrace(trace)
                .hasSourceFragmentMappedToTree(
                        PascalFragmentType.PASCAL_STRING_CONSTANT,
                        new TextRange(literalStart, literalStart + "'Hi'".length() - 1));
    }

    @Test
    @DisplayName("The parse tree retains punctuation and grammar wrappers")
    void retainsCompleteParseTree() {
        // Arrange
        String sourceCode = "program source; var x, y: integer; begin writeln((1)); writeln(2) end.";

        // Act
        CompilationTrace trace = assembleTrace(sourceCode);

        // Assert
        assertThatPascalTrace(trace)
                .hasParseTreeShape(
                        "(Program source program source ; (Variables var (Variable declaration Static x , Static y : (Type integer integer) ;)) (Main begin (Statements (statement (Writeln writeln ( (Parenthesized expression ( (Integer 1 (literal 1)) )) ))) ; (statement (Writeln writeln ( (Integer 2 (literal 2)) )))) end .) <EOF>)");
    }

    @Test
    @DisplayName("The parse tree keeps operators and punctuation inside string literals")
    void preservesOperatorsAndStringValues() {
        String sourceCode = "program example; var x: integer; begin x := 1 + 2; writeln('a,b;.(x)') end.";
        assertThatPascalTrace(assembleTrace(sourceCode))
                .hasParseTreeShape(
                        "(Program example program example ; (Variables var (Variable declaration Static x : (Type integer integer) ;)) (Main begin (Statements (statement (Assignment Target x := (Binary expression (Integer 1 (literal 1)) Operator + (Integer 2 (literal 2))))) ; (statement (Writeln writeln ( (String 'a,b;.(x)' (literal 'a,b;.(x)')) )))) end .) <EOF>)");
    }

    @Test
    @DisplayName("Functions and procedures display their names and assignment targets")
    void labelsSubroutinesAndTargets() {
        String sourceCode = "program example; function f(x: integer): integer; "
                + "begin f := x end; procedure p; begin writeln(1) end; begin p() end.";
        assertThatPascalTrace(assembleTrace(sourceCode))
                .hasParseTreeShape("(Program example program example ; (functionDeclaration (Function f function f ( "
                        + "(Parameters (Parameter declaration Parameter x : (Type integer integer))) ) : "
                        + "(Type integer integer) ; begin (Statements (statement (Assignment Target f := (Variable x x)))) end ;)) "
                        + "(functionDeclaration (Procedure p procedure p ; begin (Statements (statement "
                        + "(Writeln writeln ( (Integer 1 (literal 1)) )))) end ;)) "
                        + "(Main begin (Statements (statement (Call p p ( )))) end .) <EOF>)")
                .hasMappedJasminText(
                        PascalFragmentType.PASCAL_ASSIGNMENT_TARGET,
                        new TextRange(sourceCode.indexOf("f :="), sourceCode.indexOf("f :=")),
                        JasminFragmentType.JASMIN_STORE_LOCAL,
                        "istore 1");
    }

    @Test
    @DisplayName("Variable and parameter groups map to their complete Pascal declarations")
    void mapsDeclarationGroupsToSource() {
        String sourceCode = "program example; var first, second: integer; flag: boolean; "
                + "function f(left: integer; right: integer): integer; "
                + "var local, copy: integer; begin f := left + right end; begin first := f(1, 2) end.";
        CompilationTrace trace = assembleTrace(sourceCode);
        String globalDeclarations = "var first, second: integer; flag: boolean;";
        String parameters = "left: integer; right: integer";
        String localDeclarations = "var local, copy: integer;";
        int globalStart = sourceCode.indexOf(globalDeclarations);
        int parameterStart = sourceCode.indexOf(parameters);
        int localStart = sourceCode.indexOf(localDeclarations);
        assertThatPascalTrace(trace)
                .hasSourceFragmentMappedToTree(
                        PascalFragmentType.PASCAL_SYNTAX,
                        new TextRange(globalStart, globalStart + globalDeclarations.length() - 1))
                .hasSourceFragmentMappedToTree(
                        PascalFragmentType.PASCAL_SYNTAX,
                        new TextRange(parameterStart, parameterStart + parameters.length() - 1))
                .hasSourceFragmentMappedToTree(
                        PascalFragmentType.PASCAL_SYNTAX,
                        new TextRange(localStart, localStart + localDeclarations.length() - 1))
                .hasSourceContainment(
                        PascalFragmentType.PASCAL_SYNTAX,
                        new TextRange(globalStart, globalStart + globalDeclarations.length() - 1),
                        PascalFragmentType.PASCAL_VARIABLE_DECLARATION,
                        sourceRange(sourceCode, "first, second: integer;"))
                .hasSourceContainment(
                        PascalFragmentType.PASCAL_VARIABLE_DECLARATION,
                        sourceRange(sourceCode, "first, second: integer;"),
                        PascalFragmentType.PASCAL_GLOBAL_VARIABLE,
                        sourceRange(sourceCode, "first"))
                .hasSourceContainment(
                        PascalFragmentType.PASCAL_SYNTAX,
                        new TextRange(parameterStart, parameterStart + parameters.length() - 1),
                        PascalFragmentType.PASCAL_SYNTAX,
                        sourceRange(sourceCode, "left: integer"))
                .hasSourceContainment(
                        PascalFragmentType.PASCAL_SYNTAX,
                        sourceRange(sourceCode, "left: integer"),
                        PascalFragmentType.PASCAL_PARAMETER,
                        sourceRange(sourceCode, "left"))
                .hasSourceContainment(
                        PascalFragmentType.PASCAL_SYNTAX,
                        new TextRange(localStart, localStart + localDeclarations.length() - 1),
                        PascalFragmentType.PASCAL_VARIABLE_DECLARATION,
                        sourceRange(sourceCode, "local, copy: integer;"))
                .hasSourceContainment(
                        PascalFragmentType.PASCAL_VARIABLE_DECLARATION,
                        sourceRange(sourceCode, "local, copy: integer;"),
                        PascalFragmentType.PASCAL_LOCAL_VARIABLE,
                        sourceRange(sourceCode, "local"));
    }

    @Test
    @DisplayName("Parameters map to their own method signature descriptors")
    void mapsParameterDescriptors() {
        String sourceCode =
                "program example; function f(first, second: integer; text: string; amount: double): integer; "
                        + "begin f := first + second end; begin writeln(f(1, 2, 'hi', 3.0)) end.";
        CompilationTrace trace = assembleTrace(sourceCode);
        TextRange first = sourceRange(sourceCode, "first");
        TextRange second = sourceRange(sourceCode, "second");
        TextRange text = sourceRange(sourceCode, "text");
        TextRange amount = sourceRange(sourceCode, "amount");
        String methodSignature = ".method public static f(IILjava/lang/String;D)I";
        int descriptorStart = methodSignature.indexOf('(') + 1;
        assertThatPascalTrace(trace)
                .hasOnlyMappedJasminTexts(PascalFragmentType.PASCAL_PARAMETER, first, "I")
                .hasOnlyMappedJasminTexts(PascalFragmentType.PASCAL_PARAMETER, second, "I")
                .hasOnlyMappedJasminTexts(PascalFragmentType.PASCAL_PARAMETER, text, "Ljava/lang/String;")
                .hasOnlyMappedJasminTexts(PascalFragmentType.PASCAL_PARAMETER, amount, "D")
                .hasMappedJasminText(
                        PascalFragmentType.PASCAL_PARAMETER, first, JasminFragmentType.JASMIN_PARAMETER_TYPE, "I")
                .hasSeparateParameterDescriptors(first, second)
                .hasParameterDescriptorInSignature(first, methodSignature, descriptorStart, 1)
                .hasParameterDescriptorInSignature(second, methodSignature, descriptorStart + 1, 1)
                .hasParameterDescriptorInSignature(
                        text, methodSignature, descriptorStart + 2, "Ljava/lang/String;".length())
                .hasParameterDescriptorInSignature(
                        amount, methodSignature, descriptorStart + 2 + "Ljava/lang/String;".length(), 1);
    }

    @Test
    @DisplayName("Procedure parameters with equal names map within their own method signatures")
    void mapsProcedureParametersSeparately() {
        String sourceCode = "program example; procedure p(value: integer; enabled: boolean); begin writeln(value) end; "
                + "procedure q(value: string); begin writeln(value) end; begin p(1, true); q('hi') end.";
        CompilationTrace trace = assembleTrace(sourceCode);
        int firstValue = sourceCode.indexOf("value:");
        int secondValue = sourceCode.indexOf("value:", firstValue + 1);
        int secondValueRead = sourceCode.indexOf("value)", secondValue);
        assertThatPascalTrace(trace)
                .hasOnlyMappedJasminTexts(
                        PascalFragmentType.PASCAL_PARAMETER,
                        new TextRange(firstValue, firstValue + "value".length() - 1),
                        "I")
                .hasOnlyMappedJasminTexts(PascalFragmentType.PASCAL_PARAMETER, sourceRange(sourceCode, "enabled"), "Z")
                .hasOnlyMappedJasminTexts(
                        PascalFragmentType.PASCAL_PARAMETER,
                        new TextRange(secondValue, secondValue + "value".length() - 1),
                        "Ljava/lang/String;")
                .hasOnlyMappedJasminTexts(
                        PascalFragmentType.PASCAL_VARIABLE_REFERENCE,
                        new TextRange(secondValueRead, secondValueRead + "value".length() - 1),
                        "aload 0");
    }

    @Test
    @DisplayName("Parameter descriptor ranges retain UTF-16 positions after supplementary output")
    void mapsParameterAfterSupplementaryOutput() {
        String sourceCode = "program example; procedure p; begin writeln('\uD801\uDC00') end; "
                + "procedure q(value: integer); begin writeln(value) end; begin q(1) end.";
        assertThatPascalTrace(assembleTrace(sourceCode))
                .hasMappedJasminText(
                        PascalFragmentType.PASCAL_PARAMETER,
                        new TextRange(
                                sourceCode.indexOf("value:"), sourceCode.indexOf("value:") + "value".length() - 1),
                        JasminFragmentType.JASMIN_PARAMETER_TYPE,
                        "I");
    }

    @Test
    @DisplayName("Variable reads and writes map to their actual global fields and local slots")
    void mapsVariableReadsAndWrites() {
        String sourceCode = "program example; var shared: integer; "
                + "function f(param: integer; wide: double): integer; var local: integer; "
                + "begin writeln(wide); local := param; shared := local; f := shared end; "
                + "begin shared := f(1, 2.0) end.";
        CompilationTrace trace = assembleTrace(sourceCode);
        int wideRead = sourceCode.indexOf("wide)");
        int localTarget = sourceCode.indexOf("local :=");
        int parameterRead = sourceCode.indexOf("param;", localTarget);
        int globalTarget = sourceCode.indexOf("shared := local");
        int localRead = sourceCode.indexOf("local;", globalTarget);
        int globalRead = sourceCode.indexOf("shared end");
        assertThatPascalTrace(trace)
                .hasOnlyMappedJasminTexts(
                        PascalFragmentType.PASCAL_GLOBAL_VARIABLE,
                        sourceRange(sourceCode, "shared"),
                        ".field public static shared I")
                .hasOnlyMappedJasminTexts(PascalFragmentType.PASCAL_LOCAL_VARIABLE, sourceRange(sourceCode, "local"))
                .hasOnlyMappedJasminTexts(
                        PascalFragmentType.PASCAL_VARIABLE_REFERENCE,
                        new TextRange(wideRead, wideRead + "wide".length() - 1),
                        "dload 1")
                .hasOnlyMappedJasminTexts(
                        PascalFragmentType.PASCAL_ASSIGNMENT_TARGET,
                        new TextRange(localTarget, localTarget + "local".length() - 1),
                        "istore 4")
                .hasOnlyMappedJasminTexts(
                        PascalFragmentType.PASCAL_VARIABLE_REFERENCE,
                        new TextRange(parameterRead, parameterRead + "param".length() - 1),
                        "iload 0")
                .hasOnlyMappedJasminTexts(
                        PascalFragmentType.PASCAL_ASSIGNMENT_TARGET,
                        new TextRange(globalTarget, globalTarget + "shared".length() - 1),
                        "putstatic example/shared I")
                .hasOnlyMappedJasminTexts(
                        PascalFragmentType.PASCAL_VARIABLE_REFERENCE,
                        new TextRange(localRead, localRead + "local".length() - 1),
                        "iload 4")
                .hasOnlyMappedJasminTexts(
                        PascalFragmentType.PASCAL_VARIABLE_REFERENCE,
                        new TextRange(globalRead, globalRead + "shared".length() - 1),
                        "getstatic example/shared I")
                .hasMappedJasminText(
                        PascalFragmentType.PASCAL_ASSIGNMENT_TARGET,
                        new TextRange(localTarget, localTarget + "local".length() - 1),
                        JasminFragmentType.JASMIN_STORE_LOCAL,
                        "istore 4")
                .hasMappedJasminText(
                        PascalFragmentType.PASCAL_VARIABLE_REFERENCE,
                        new TextRange(parameterRead, parameterRead + "param".length() - 1),
                        JasminFragmentType.JASMIN_LOAD_LOCAL,
                        "iload 0")
                .hasMappedJasminText(
                        PascalFragmentType.PASCAL_ASSIGNMENT_TARGET,
                        new TextRange(globalTarget, globalTarget + "shared".length() - 1),
                        JasminFragmentType.JASMIN_STORE_GLOBAL,
                        "putstatic example/shared I")
                .hasMappedJasminText(
                        PascalFragmentType.PASCAL_VARIABLE_REFERENCE,
                        new TextRange(localRead, localRead + "local".length() - 1),
                        JasminFragmentType.JASMIN_LOAD_LOCAL,
                        "iload 4")
                .hasMappedJasminText(
                        PascalFragmentType.PASCAL_VARIABLE_REFERENCE,
                        new TextRange(globalRead, globalRead + "shared".length() - 1),
                        JasminFragmentType.JASMIN_LOAD_GLOBAL,
                        "getstatic example/shared I");
    }

    @Test
    @DisplayName("A declaration initializer has no Jasmin mapping when the generator emits no initialization")
    void leavesUnemittedInitializerUnmapped() {
        String sourceCode = "program example; var x: integer = 7; begin writeln(x) end.";
        assertThatPascalTrace(assembleTrace(sourceCode))
                .hasOnlyMappedJasminTexts(
                        PascalFragmentType.PASCAL_GLOBAL_VARIABLE,
                        new TextRange(sourceCode.indexOf("x:"), sourceCode.indexOf("x:")),
                        ".field public static x I")
                .hasOnlyMappedJasminTexts(PascalFragmentType.PASCAL_INTEGER_CONSTANT, sourceRange(sourceCode, "7"));
    }

    @Test
    @DisplayName("A variable initializer retains its equals token and value")
    void labelsVariableInitializer() {
        String sourceCode = "program example; var x: integer = 1; begin writeln(x) end.";
        assertThatPascalTrace(assembleTrace(sourceCode))
                .hasParseTreeShape("(Program example program example ; (Variables var (Variable declaration Static x : "
                        + "(Type integer integer) = (Integer 1 (literal 1)) ;)) "
                        + "(Main begin (Statements (statement (Writeln writeln ( (Variable x x) )))) end .) <EOF>)");
    }

    @Test
    @DisplayName("Repeated literals map to their own generated instruction ranges")
    void mapsRepeatedLiteralsSeparately() {
        // Arrange
        String sourceCode = "program repeated; var x: integer; begin x := (1 + 1) * 2 end.";
        int firstLiteralOffset = sourceCode.indexOf("1 + 1");
        int secondLiteralOffset = sourceCode.indexOf("1", firstLiteralOffset + 1);

        // Act
        CompilationTrace trace = assembleTrace(sourceCode);

        // Assert
        assertThatPascalTrace(trace)
                .hasSeparateLiteralOutput(
                        new TextRange(firstLiteralOffset, firstLiteralOffset),
                        new TextRange(secondLiteralOffset, secondLiteralOffset),
                        "ldc 1");
    }

    @Test
    @DisplayName("Jasmin ranges use UTF-16 offsets after a supplementary character in the output")
    void mapsJasminAfterSupplementaryCharacter() {
        // Arrange
        String sourceCode = "program hello; begin writeln('\uD801\uDC00'); writeln(2) end.";
        int literalOffset = sourceCode.indexOf("2");

        // Act
        CompilationTrace trace = assembleTrace(sourceCode);

        // Assert
        assertThatPascalTrace(trace)
                .hasMappedJasminText(
                        PascalFragmentType.PASCAL_INTEGER_CONSTANT,
                        new TextRange(literalOffset, literalOffset),
                        JasminFragmentType.JASMIN_CONSTANT,
                        "ldc 2");
    }

    @Test
    @DisplayName("A parenthesized tree node and its source expression share one Jasmin template fragment")
    void mapsSharedTemplateToBothExpressions() {
        // Arrange
        String sourceCode = "program repeated; var x: integer; begin x := (1 + 1) * 2 end.";
        int innerStart = sourceCode.indexOf("1 + 1");

        // Act
        CompilationTrace trace = assembleTrace(sourceCode);

        // Assert
        assertThatPascalTrace(trace)
                .hasSharedParenthesizedOutput(
                        new TextRange(innerStart, innerStart + "1 + 1".length() - 1), "ldc 1\n    ldc 1\n    iadd");
    }

    @Test
    @DisplayName("Nested expression templates retain their parent relation in the trace")
    void connectsNestedTemplateFragments() {
        // Arrange
        String sourceCode = "program math; begin writeln(10 + 5 * 2) end.";
        int enclosingStart = sourceCode.indexOf("10 + 5 * 2");
        int innerStart = sourceCode.indexOf("5 * 2");

        // Act
        CompilationTrace trace = assembleTrace(sourceCode);

        // Assert
        assertThatPascalTrace(trace)
                .hasNestedArithmeticTemplates(
                        new TextRange(enclosingStart, enclosingStart + "10 + 5 * 2".length() - 1),
                        new TextRange(innerStart, innerStart + "5 * 2".length() - 1));
    }

    @Test
    @DisplayName("Directly visited statement lists map to their generated Jasmin block")
    void observesDirectStatementListVisits() {
        // Arrange
        String sourceCode = "program hello; begin writeln(1) end.";
        int statementStart = sourceCode.indexOf("writeln(1)");

        // Act
        CompilationTrace trace = assembleTrace(sourceCode);

        // Assert
        assertThatPascalTrace(trace)
                .hasMappedJasminText(
                        PascalFragmentType.PASCAL_STATEMENT_BLOCK,
                        new TextRange(statementStart, statementStart + "writeln(1)".length() - 1),
                        JasminFragmentType.JASMIN_STATEMENT_BLOCK,
                        "getstatic java/lang/System/out Ljava/io/PrintStream;\n    ldc 1\n    invokevirtual java/io/PrintStream/println(I)V");
    }

    @Test
    @DisplayName("Global declarations and assignment targets map to their generated instructions")
    void mapsGlobalDeclarationAndAssignmentTarget() {
        String sourceCode = "program example; var x: integer; begin x := 1 + 2 end.";
        CompilationTrace trace = assembleTrace(sourceCode);
        int declaration = sourceCode.indexOf("x:");
        int target = sourceCode.indexOf("x :=");
        int expression = sourceCode.indexOf("1 + 2");

        assertThatPascalTrace(trace)
                .hasMappedJasminText(
                        PascalFragmentType.PASCAL_GLOBAL_VARIABLE,
                        new TextRange(declaration, declaration),
                        JasminFragmentType.JASMIN_FIELD,
                        ".field public static x I")
                .hasMappedJasminText(
                        PascalFragmentType.PASCAL_ASSIGNMENT_TARGET,
                        new TextRange(target, target),
                        JasminFragmentType.JASMIN_STORE_GLOBAL,
                        "putstatic example/x I")
                .hasMappedJasminText(
                        PascalFragmentType.PASCAL_BINARY_EXPRESSION,
                        new TextRange(expression, expression + "1 + 2".length() - 1),
                        JasminFragmentType.JASMIN_BINARY_EXPRESSION,
                        "ldc 1\n    ldc 2\n    iadd");
    }

    @Test
    @DisplayName("Comparison expressions map to their generated comparison blocks")
    void mapsComparisonBlocks() {
        String sourceCode = "program example; begin if 1 < 2 then writeln(1); if 1.0 >= 2.0 then writeln(2) end.";
        CompilationTrace trace = assembleTrace(sourceCode);
        int integerExpression = sourceCode.indexOf("1 < 2");
        int doubleExpression = sourceCode.indexOf("1.0 >= 2.0");

        assertThatPascalTrace(trace)
                .hasMappedJasminText(
                        PascalFragmentType.PASCAL_BINARY_EXPRESSION,
                        new TextRange(integerExpression, integerExpression + "1 < 2".length() - 1),
                        JasminFragmentType.JASMIN_COMPARISON,
                        "ldc 1\n    ldc 2\n    if_icmplt L0\n    iconst_0\n    goto L1\n    L0:\n    iconst_1\n    L1:")
                .hasMappedJasminText(
                        PascalFragmentType.PASCAL_BINARY_EXPRESSION,
                        new TextRange(doubleExpression, doubleExpression + "1.0 >= 2.0".length() - 1),
                        JasminFragmentType.JASMIN_COMPARISON,
                        "ldc2_w 1.0\n    ldc2_w 2.0\n    dcmpg\n\n    ifge L4\n    iconst_0\n    goto L5\n    L4:\n    iconst_1\n    L5:");
    }

    @Test
    @DisplayName("Operator attributes map separately to the emitted Jasmin opcodes")
    void mapsOperatorOpcodes() {
        String sourceCode =
                "program example; begin writeln(1 + 2 + 3); if 1 < 2 then writeln(1); if 1.0 >= 2.0 then writeln(2) end.";
        CompilationTrace trace = assembleTrace(sourceCode);
        int firstPlus = sourceCode.indexOf('+');
        int secondPlus = sourceCode.indexOf('+', firstPlus + 1);
        int less = sourceCode.indexOf('<');
        int greaterOrEqual = sourceCode.indexOf(">=");
        assertThatPascalTrace(trace)
                .hasOnlyMappedJasminTexts(
                        PascalFragmentType.PASCAL_OPERATOR, new TextRange(firstPlus, firstPlus), "iadd")
                .hasOnlyMappedJasminTexts(
                        PascalFragmentType.PASCAL_OPERATOR, new TextRange(secondPlus, secondPlus), "iadd")
                .hasSeparateOperatorOutput(
                        new TextRange(firstPlus, firstPlus), new TextRange(secondPlus, secondPlus), "iadd")
                .hasOnlyMappedJasminTexts(PascalFragmentType.PASCAL_OPERATOR, new TextRange(less, less), "if_icmplt L0")
                .hasOnlyMappedJasminTexts(PascalFragmentType.PASCAL_SYNTAX, new TextRange(less, less), "if_icmplt L0")
                .hasOnlyMappedJasminTexts(
                        PascalFragmentType.PASCAL_SYNTAX,
                        new TextRange(greaterOrEqual, greaterOrEqual + 1),
                        "dcmpg",
                        "ifge L4")
                .hasOnlyMappedJasminTexts(
                        PascalFragmentType.PASCAL_OPERATOR,
                        new TextRange(greaterOrEqual, greaterOrEqual + 1),
                        "dcmpg",
                        "ifge L4")
                .hasMappedJasminText(
                        PascalFragmentType.PASCAL_OPERATOR,
                        new TextRange(firstPlus, firstPlus),
                        JasminFragmentType.JASMIN_INSTRUCTION,
                        "iadd")
                .hasMappedJasminText(
                        PascalFragmentType.PASCAL_OPERATOR,
                        new TextRange(secondPlus, secondPlus),
                        JasminFragmentType.JASMIN_INSTRUCTION,
                        "iadd")
                .hasMappedJasminText(
                        PascalFragmentType.PASCAL_OPERATOR,
                        new TextRange(less, less),
                        JasminFragmentType.JASMIN_INSTRUCTION,
                        "if_icmplt L0")
                .hasMappedJasminText(
                        PascalFragmentType.PASCAL_OPERATOR,
                        new TextRange(greaterOrEqual, greaterOrEqual + 1),
                        JasminFragmentType.JASMIN_INSTRUCTION,
                        "dcmpg")
                .hasMappedJasminText(
                        PascalFragmentType.PASCAL_OPERATOR,
                        new TextRange(greaterOrEqual, greaterOrEqual + 1),
                        JasminFragmentType.JASMIN_INSTRUCTION,
                        "ifge L4");
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("operatorCases")
    @DisplayName("Pascal operators map to the instructions emitted for their types")
    void mapsSupportedOperators(String expression, String operator, String[] expectedInstructions) {
        String sourceCode = "program example; begin writeln(" + expression + ") end.";
        int operatorOffset = sourceCode.indexOf(expression) + expression.indexOf(operator);
        assertThatPascalTrace(assembleTrace(sourceCode))
                .hasOnlyMappedJasminTexts(
                        PascalFragmentType.PASCAL_OPERATOR,
                        new TextRange(operatorOffset, operatorOffset + operator.length() - 1),
                        expectedInstructions);
    }

    /** Supplies supported operators with representative operand types. */
    private static Stream<Arguments> operatorCases() {
        return Stream.of(
                Arguments.of("1 + 2", "+", new String[] {"iadd"}),
                Arguments.of("1 - 2", "-", new String[] {"isub"}),
                Arguments.of("1 * 2", "*", new String[] {"imul"}),
                Arguments.of("1 / 2", "/", new String[] {"idiv"}),
                Arguments.of("1 mod 2", "mod", new String[] {"irem"}),
                Arguments.of("1.0 + 2", "+", new String[] {"dadd"}),
                Arguments.of("1.0 - 2.0", "-", new String[] {"dsub"}),
                Arguments.of("1.0 * 2.0", "*", new String[] {"dmul"}),
                Arguments.of("1.0 / 2.0", "/", new String[] {"ddiv"}),
                Arguments.of("true and false", "and", new String[] {"iand"}),
                Arguments.of("true or false", "or", new String[] {"ior"}),
                Arguments.of("-1", "-", new String[] {"ineg"}),
                Arguments.of("-1.0", "-", new String[] {"dneg"}),
                Arguments.of("not true", "not", new String[] {"iconst_1", "ixor"}),
                Arguments.of("1 = 2", "=", new String[] {"if_icmpeq L0"}),
                Arguments.of("1 <> 2", "<>", new String[] {"if_icmpne L0"}),
                Arguments.of("1 < 2", "<", new String[] {"if_icmplt L0"}),
                Arguments.of("1 <= 2", "<=", new String[] {"if_icmple L0"}),
                Arguments.of("1 > 2", ">", new String[] {"if_icmpgt L0"}),
                Arguments.of("1 >= 2", ">=", new String[] {"if_icmpge L0"}),
                Arguments.of("1.0 = 2.0", "=", new String[] {"dcmpg", "ifeq L0"}),
                Arguments.of("1.0 <> 2.0", "<>", new String[] {"dcmpg", "ifne L0"}),
                Arguments.of("1.0 < 2.0", "<", new String[] {"dcmpg", "iflt L0"}),
                Arguments.of("1.0 <= 2.0", "<=", new String[] {"dcmpg", "ifle L0"}),
                Arguments.of("1.0 > 2.0", ">", new String[] {"dcmpg", "ifgt L0"}),
                Arguments.of("1.0 >= 2.0", ">=", new String[] {"dcmpg", "ifge L0"}),
                Arguments.of("true = false", "=", new String[] {"if_icmpeq L0"}),
                Arguments.of("true <> false", "<>", new String[] {"if_icmpne L0"}),
                Arguments.of("'a' = 'b'", "=", new String[] {
                    "invokevirtual java/lang/String/equals(Ljava/lang/Object;)Z", "ifne L0"
                }),
                Arguments.of("'a' <> 'b'", "<>", new String[] {
                    "invokevirtual java/lang/String/equals(Ljava/lang/Object;)Z", "ifeq L0"
                }));
    }

    @Test
    @DisplayName("Unary plus has no generated instruction of its own")
    void unaryPlusHasNoDirectInstruction() {
        String sourceCode = "program example; begin writeln(+1) end.";
        int operator = sourceCode.indexOf('+');
        assertThatPascalTrace(assembleTrace(sourceCode))
                .hasOnlyMappedJasminTexts(PascalFragmentType.PASCAL_OPERATOR, new TextRange(operator, operator));
    }

    @Test
    @DisplayName("A function comparison maps its operator only to the comparison instruction")
    void mapsFunctionComparisonOperator() {
        String sourceCode = "program example; function Func(p: integer): integer; "
                + "begin if p > 10 then Func := 1 else Func := 2 end; begin writeln(Func(1)) end.";
        int operator = sourceCode.indexOf('>');
        assertThatPascalTrace(assembleTrace(sourceCode))
                .hasOnlyMappedJasminTexts(
                        PascalFragmentType.PASCAL_OPERATOR, new TextRange(operator, operator), "if_icmpgt L0");
    }

    @Test
    @DisplayName("Then and else statements remain inside their generated if block")
    void mapsIfBranchStatements() {
        String sourceCode = "program example; begin if 1 < 2 then writeln(1) else writeln(2) end.";
        CompilationTrace trace = assembleTrace(sourceCode);
        int ifStart = sourceCode.indexOf("if ");
        int thenStart = sourceCode.indexOf("writeln(1)");
        int elseStart = sourceCode.indexOf("writeln(2)");
        TextRange ifRange = new TextRange(ifStart, elseStart + "writeln(2)".length() - 1);

        assertThatPascalTrace(trace)
                .hasContainedJasmin(
                        PascalFragmentType.PASCAL_IF_STATEMENT,
                        ifRange,
                        PascalFragmentType.PASCAL_WRITELN_STATEMENT,
                        new TextRange(thenStart, thenStart + "writeln(1)".length() - 1))
                .hasContainedJasmin(
                        PascalFragmentType.PASCAL_IF_STATEMENT,
                        ifRange,
                        PascalFragmentType.PASCAL_WRITELN_STATEMENT,
                        new TextRange(elseStart, elseStart + "writeln(2)".length() - 1));
    }

    @Test
    @DisplayName("Nested if statements retain their generated containment")
    void mapsNestedIfStatements() {
        String sourceCode = "program example; begin if 1 < 2 then if 2 < 3 then writeln(1) end.";
        int outerStart = sourceCode.indexOf("if ");
        int innerStart = sourceCode.indexOf("if ", outerStart + 1);
        int statementStart = sourceCode.indexOf("writeln(1)");
        int end = statementStart + "writeln(1)".length() - 1;
        assertThatPascalTrace(assembleTrace(sourceCode))
                .hasContainedJasmin(
                        PascalFragmentType.PASCAL_IF_STATEMENT,
                        new TextRange(outerStart, end),
                        PascalFragmentType.PASCAL_IF_STATEMENT,
                        new TextRange(innerStart, end))
                .hasContainedJasmin(
                        PascalFragmentType.PASCAL_IF_STATEMENT,
                        new TextRange(innerStart, end),
                        PascalFragmentType.PASCAL_WRITELN_STATEMENT,
                        new TextRange(statementStart, end));
    }

    @Test
    @DisplayName("Local assignment targets map to their generated store")
    void mapsLocalAssignmentTarget() {
        String sourceCode = "program example; procedure p; var x: integer; begin x := 1 end; begin p() end.";
        int target = sourceCode.indexOf("x :=");
        assertThatPascalTrace(assembleTrace(sourceCode))
                .hasMappedJasminText(
                        PascalFragmentType.PASCAL_ASSIGNMENT_TARGET,
                        new TextRange(target, target),
                        JasminFragmentType.JASMIN_STORE_LOCAL,
                        "istore 0");
    }

    /** Locates the inclusive range of a source construct used in this test. */
    private TextRange sourceRange(String sourceCode, String sourceText) {
        int start = sourceCode.indexOf(sourceText);
        assertThat(start).isGreaterThanOrEqualTo(0);
        return new TextRange(start, start + sourceText.length() - 1);
    }

    /** Assembles a real compiler result and checks its complete graph before inspecting mappings. */
    private CompilationTrace assembleTrace(String sourceCode) {
        SourceDocument sourceDocument = new SourceDocument("test.pas", sourceCode);
        CollectedPascalCompilation collectedCompilation = collectedCompilation(sourceDocument);
        CompilationTrace trace = traceAssemblyService().assemble(collectedCompilation);
        new CompilationTraceValidationService().validate(trace);
        return trace;
    }
}
