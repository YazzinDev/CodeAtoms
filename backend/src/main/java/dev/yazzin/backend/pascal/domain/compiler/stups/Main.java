package dev.yazzin.backend.pascal.domain.compiler.stups;

import dev.yazzin.backend.pascal.domain.compiler.stups.compile.CodeGenerator;
import dev.yazzin.backend.pascal.domain.compiler.stups.compile.TypeChecker;
import dev.yazzin.backend.pascal.domain.compiler.stups.constprop.ConstantPropagationAnalyzer;
import dev.yazzin.backend.pascal.domain.compiler.stups.generated.PascalLexer;
import dev.yazzin.backend.pascal.domain.compiler.stups.generated.PascalParser;
import dev.yazzin.backend.pascal.domain.compiler.stups.liveness.LivenessAnalyzer;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import org.antlr.v4.runtime.*;
import org.antlr.v4.runtime.tree.ParseTree;
import org.stringtemplate.v4.ST;

public class Main {

    public static void main(String[] args) {

        if (args.length != 2) {
            System.out.println("Usage: java StupsCompiler <mode> <filename.pas>");
            System.out.println("Modes: -compile, -liveness, -constants");
            return;
        }

        String mode = args[0];
        String fileName = args[1];

        try {
            switch (mode) {
                case "-compile":
                    runCompiler(fileName);
                    break;
                case "-liveness":
                    runLivenessAnalysis(fileName);
                    break;
                case "-constants":
                    runConstantPropagation(fileName);
                    break;
                default:
                    System.out.println("Error: Unknown mode '" + mode + "'");
                    System.out.println("Usage: java StupsCompiler -compile <filename>");
            }

        } catch (IOException e) {
            System.out.println("Error: File not found '" + fileName + "'");
        } catch (Exception e) {
            System.out.println("Error: " + e.getMessage());
        }
    }

    private static void runCompiler(String inputFileName) throws IOException {
        CharStream input = CharStreams.fromFileName(inputFileName);
        PascalLexer lexer = new PascalLexer(input);
        CommonTokenStream tokens = new CommonTokenStream(lexer);
        PascalParser parser = new PascalParser(tokens);

        parser.removeErrorListeners();
        parser.addErrorListener(new SyntaxErrorListener());

        PascalParser.ProgramFileContext tree = parser.programFile();

        if (parser.getNumberOfSyntaxErrors() > 0) {
            return;
        }

        String className = tree.ID().getText();

        TypeChecker typeChecker = new TypeChecker();
        typeChecker.visit(tree);

        if (typeChecker.hasErrors()) {
            return;
        }

        CodeGenerator codeGen = new CodeGenerator(typeChecker.getNodeTypes(), typeChecker.getGlobalScope(), className);
        ST jasminCode = codeGen.visit(tree);

        String outputFileName = inputFileName.substring(0, inputFileName.lastIndexOf('.')) + ".j";
        Files.writeString(Path.of(outputFileName), jasminCode.render());
    }

    private static void runLivenessAnalysis(String inputFileName) throws IOException {
        ParseTree tree = setupParseTree(inputFileName);

        TypeChecker typeChecker = new TypeChecker();
        typeChecker.visit(tree);

        LivenessAnalyzer analyzer = new LivenessAnalyzer();
        analyzer.analyze(tree);

        int registers = analyzer.getMinRegisters();
        System.out.println("Registers: " + registers);
    }

    private static void runConstantPropagation(String inputFileName) throws IOException {
        ParseTree tree = setupParseTree(inputFileName);

        TypeChecker typeChecker = new TypeChecker();
        typeChecker.visit(tree);

        ConstantPropagationAnalyzer analyzer = new ConstantPropagationAnalyzer();
        analyzer.visit(tree);

        System.out.println(analyzer.getConstantPropagationString());
    }

    private static ParseTree setupParseTree(String inputFileName) throws IOException {
        CharStream input = CharStreams.fromFileName(inputFileName);
        PascalLexer lexer = new PascalLexer(input);
        CommonTokenStream tokens = new CommonTokenStream(lexer);
        PascalParser parser = new PascalParser(tokens);

        return parser.programFile();
    }

    static class SyntaxErrorListener extends BaseErrorListener {
        @Override
        public void syntaxError(
                Recognizer<?, ?> recognizer,
                Object offendingSymbol,
                int line,
                int charPositionInLine,
                String msg,
                RecognitionException e) {

            System.out.printf("Parse Error: Line %d: %s%n", line, msg);
        }
    }
}
