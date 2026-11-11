package dev.yazzin.backend.pascal.domain.compiler.stups;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.pascal.domain.compiler.stups.compile.CodeGenerator;
import dev.yazzin.backend.pascal.domain.compiler.stups.compile.TypeChecker;
import dev.yazzin.backend.pascal.domain.compiler.stups.generated.PascalLexer;
import dev.yazzin.backend.pascal.domain.compiler.stups.generated.PascalParser;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import org.antlr.v4.runtime.CharStreams;
import org.antlr.v4.runtime.CommonTokenStream;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.stringtemplate.v4.ST;

public class CompilerTest {

    private String compileToString(String pascalCode) {
        var input = CharStreams.fromString(pascalCode);
        var lexer = new PascalLexer(input);
        var tokens = new CommonTokenStream(lexer);
        var parser = new PascalParser(tokens);

        parser.removeErrorListeners();

        PascalParser.ProgramFileContext tree = parser.programFile();

        if (parser.getNumberOfSyntaxErrors() > 0) {
            throw new RuntimeException("Syntax Error in Test Case");
        }

        String className = tree.ID().getText();

        TypeChecker typeChecker = new TypeChecker();
        typeChecker.visit(tree);

        if (typeChecker.hasErrors()) {
            throw new RuntimeException("Type Check Error in Test Case");
        }

        CodeGenerator codeGen = new CodeGenerator(typeChecker.getNodeTypes(), typeChecker.getGlobalScope(), className);
        ST resultST = codeGen.visit(tree);

        return resultST.render();
    }

    private String readFile(String filename) throws IOException {
        Path path =
                Path.of("src/test/resources/pascal/stups", filename.substring(0, filename.lastIndexOf('.')), filename);
        return Files.readString(path);
    }

    @ParameterizedTest
    @ValueSource(
            strings = {
                "test01_hello",
                "test02_math",
                "test03_if",
                "test04_loop",
                "test05_func",
                "test06_writeln_types",
                "test07_multi_var",
                "test08_implicit_cast",
                "test09_string_eq",
                "test10_double_cmp",
                "test16_bool_and",
                "test17_bool_or",
                "test18_bool_not",
                "test19_nested_if",
                "test20_nested_while",
                "test21_recursion_fact",
                "test22_recursion_fib",
                "test23_arithmetic_precedence",
                "test24_mod_operator",
                "test25_unary_minus",
                "test26_scope_shadowing",
                "test27_param_shadowing",
                "test28_many_args",
                "test29_many_locals",
                "test30_procedure_call",
                "test31_double_arithmetic",
                "test32_int_double_mix",
                "test33_comparison_eq",
                "test34_comparison_neq",
                "test35_comparison_lt",
                "test36_comparison_gt",
                "test37_comparison_lte",
                "test38_comparison_gte",
                "test39_boolean_vars",
                "test40_while_complex_cond",
                "test41_if_complex_cond",
                "test42_empty_statement",
                "test43_comments",
                "test44_large_program"
            })
    void testCompiler(String fileNameBase) throws IOException {
        String pascalCode = readFile(fileNameBase + ".pas");
        String expectedJasmin = readFile(fileNameBase + ".j");

        String actualJasmin = compileToString(pascalCode);

        assertThat(actualJasmin)
                .as("Compilation failed for " + fileNameBase)
                .isEqualToNormalizingWhitespace(expectedJasmin);
    }
}
