package dev.yazzin.backend;

import static com.tngtech.archunit.core.domain.JavaClass.Predicates.resideInAnyPackage;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.methods;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;
import static org.assertj.core.api.Assertions.assertThat;

import com.tngtech.archunit.base.DescribedPredicate;
import com.tngtech.archunit.core.domain.Dependency;
import com.tngtech.archunit.core.domain.JavaClass;
import com.tngtech.archunit.core.domain.JavaClasses;
import com.tngtech.archunit.core.domain.JavaCodeUnit;
import com.tngtech.archunit.core.domain.JavaConstructorCall;
import com.tngtech.archunit.core.domain.JavaMethod;
import com.tngtech.archunit.core.domain.JavaType;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.lang.ArchCondition;
import com.tngtech.archunit.lang.ArchRule;
import com.tngtech.archunit.lang.CompositeArchRule;
import com.tngtech.archunit.lang.ConditionEvents;
import com.tngtech.archunit.lang.EvaluationResult;
import com.tngtech.archunit.lang.SimpleConditionEvent;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.ast.JackAstBuilder;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.semantics.JackSemanticAnalyzer;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.syntax.JackSourceParser;
import dev.yazzin.backend.nand2tetris.domain.compiler.vm.VmCompiler;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.AstNode;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmInstruction;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import dev.yazzin.backend.pascal.domain.compiler.StupsPascalCompiler;
import dev.yazzin.backend.pascal.domain.model.PascalCompilationResult;
import dev.yazzin.backend.pascal.domain.model.PascalRenderedFragment;
import dev.yazzin.backend.pascal.domain.observation.compiler.PascalCompilationObserver;
import dev.yazzin.backend.pascal.domain.observation.trace.PascalCompilationTraceObserver;
import dev.yazzin.backend.pascal.domain.observation.trace.PascalTreeFragment;
import dev.yazzin.backend.pascal.domain.service.trace.PascalParseTreeRepresentationProjectionService;
import org.antlr.v4.runtime.tree.ParseTreeVisitor;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.stereotype.Controller;

@DisplayName("Backend architecture dependencies")
class OnionArchitectureTest {
    private static final DescribedPredicate<JavaClass> OUTSIDE_PASCAL_PARSE_TREE_HANDLING = DescribedPredicate.describe(
            "outside Pascal parse tree handling",
            type -> !type.getName().equals(PascalCompilationResult.Success.class.getName())
                    && !type.getName().equals(PascalRenderedFragment.class.getName())
                    && !type.getName().equals(PascalCompilationObserver.class.getName())
                    && !type.getName().equals(PascalCompilationTraceObserver.class.getName())
                    && !type.getName().equals(PascalTreeFragment.class.getName())
                    && !type.getName().equals(PascalParseTreeRepresentationProjectionService.class.getName()));
    private static final String ROOT_PACKAGE = BackendApplication.class.getPackageName();
    private static final String DOMAIN_PACKAGE = ROOT_PACKAGE + "..domain..";
    private static final String APPLICATION_PACKAGE = ROOT_PACKAGE + "..application..";
    private static final String PRESENTATION_PACKAGE = ROOT_PACKAGE + "..presentation..";
    private static final String INFRASTRUCTURE_PACKAGE = ROOT_PACKAGE + "..infrastructure..";
    private static final String CONFIG_PACKAGE = ROOT_PACKAGE + "..config..";
    private static final String JACK_PACKAGE = ROOT_PACKAGE + ".nand2tetris.domain.compiler.jack..";
    private static final String ANALYSIS_PACKAGE = ROOT_PACKAGE + ".nand2tetris.domain.compiler.jack.analysis..";
    private static final String SYNTAX_PACKAGE = ROOT_PACKAGE + ".nand2tetris.domain.compiler.jack.analysis.syntax..";
    private static final String SEMANTICS_PACKAGE =
            ROOT_PACKAGE + ".nand2tetris.domain.compiler.jack.analysis.semantics..";
    private static final String AST_BUILDING_PACKAGE =
            ROOT_PACKAGE + ".nand2tetris.domain.compiler.jack.analysis.ast..";
    private static final String VM_GENERATION_PACKAGE = ROOT_PACKAGE + ".nand2tetris.domain.compiler.vm..";
    private static final String GENERATED_ANTLR_PACKAGE =
            ROOT_PACKAGE + ".nand2tetris.domain.compiler.jack.analysis.syntax.generated..";
    private static final String PASCAL_COMPILER_PACKAGE = ROOT_PACKAGE + ".pascal.domain.compiler..";
    private static final String STUPS_SOURCE_PACKAGE = ROOT_PACKAGE + ".pascal.domain.compiler.stups..";
    private static final String PASCAL_GENERATED_PACKAGE = ROOT_PACKAGE + ".pascal.domain.compiler.stups.generated..";
    private static final String[] EXCEPTION_PACKAGES = {
        ROOT_PACKAGE + "..domain.exception..",
        ROOT_PACKAGE + "..application.exception..",
        ROOT_PACKAGE + "..infrastructure.exception..",
        ROOT_PACKAGE + "..presentation.exception..",
        ROOT_PACKAGE + "..config.exception.."
    };
    private static JavaClasses productionClasses;

    @Test
    @DisplayName("Each compiler module places its classes in an onion layer")
    void moduleClassesBelongToAnOnionLayer() {
        // Arrange
        ArchRule architectureRule = classes()
                .that()
                .resideInAnyPackage(
                        ROOT_PACKAGE + ".nand2tetris..", ROOT_PACKAGE + ".pascal..", ROOT_PACKAGE + ".shared..")
                .should()
                .resideInAnyPackage(
                        ROOT_PACKAGE + ".*.application..",
                        ROOT_PACKAGE + ".*.domain..",
                        ROOT_PACKAGE + ".*.presentation..",
                        ROOT_PACKAGE + ".*.infrastructure..",
                        ROOT_PACKAGE + ".*.config..");

        // Act
        EvaluationResult evaluation = architectureRule.evaluate(productionClasses);

        // Assert
        assertThat(evaluation.hasViolation())
                .as(evaluation.getFailureReport().toString())
                .isFalse();
    }

    @Test
    @DisplayName("Shared code does not depend on compiler-specific code")
    void sharedCodeDoesNotDependOnCompilerSpecificCode() {
        // Arrange
        ArchRule architectureRule = noClasses()
                .that()
                .resideInAPackage(ROOT_PACKAGE + ".shared..")
                .should()
                .dependOnClassesThat()
                .resideInAnyPackage(ROOT_PACKAGE + ".nand2tetris..", ROOT_PACKAGE + ".pascal..");

        // Act
        EvaluationResult evaluation = architectureRule.evaluate(productionClasses);

        // Assert
        assertThat(evaluation.hasViolation())
                .as(evaluation.getFailureReport().toString())
                .isFalse();
    }

    @Test
    @DisplayName("Nand2Tetris and Pascal compile independently of each other")
    void compilerPackagesDoNotDependOnEachOther() {
        // Arrange
        String nand2TetrisPackage = ROOT_PACKAGE + ".nand2tetris..";
        String pascalPackage = ROOT_PACKAGE + ".pascal..";
        ArchRule nand2TetrisDependencyRule = noClasses()
                .that()
                .resideInAPackage(nand2TetrisPackage)
                .should()
                .dependOnClassesThat()
                .resideInAPackage(pascalPackage);
        ArchRule pascalDependencyRule = noClasses()
                .that()
                .resideInAPackage(pascalPackage)
                .should()
                .dependOnClassesThat()
                .resideInAPackage(nand2TetrisPackage);

        // Act
        EvaluationResult evaluation = CompositeArchRule.of(nand2TetrisDependencyRule)
                .and(pascalDependencyRule)
                .evaluate(productionClasses);

        // Assert
        assertThat(evaluation.hasViolation())
                .as(evaluation.getFailureReport().toString())
                .isFalse();
    }

    @Test
    @DisplayName("Hack translation consumes VM instructions without constructing them")
    void hackCannotCreateVmInstructions() {
        // Arrange
        ArchCondition<JavaClass> consumeVmInstructions = new ArchCondition<>("not create VM instructions") {
            @Override
            public void check(JavaClass item, ConditionEvents events) {
                for (JavaConstructorCall call : item.getConstructorCallsFromSelf()) {
                    boolean createsVm = call.getTargetOwner().isAssignableTo(VmInstruction.class);
                    events.add(new SimpleConditionEvent(call, !createsVm, call.getDescription()));
                }
            }
        };
        ArchRule architectureRule = classes()
                .that()
                .resideInAnyPackage(
                        ROOT_PACKAGE + ".nand2tetris.domain.compiler.hack..",
                        ROOT_PACKAGE + ".nand2tetris.domain.service.hack..")
                .should(consumeVmInstructions);

        // Act
        EvaluationResult evaluation = architectureRule.evaluate(productionClasses);

        // Assert
        assertThat(evaluation.hasViolation())
                .as(evaluation.getFailureReport().toString())
                .isFalse();
    }

    @Test
    @DisplayName("Only semantic analysis may declare symbols or create scopes")
    void symbolMutationRemainsInsideSemantics() {
        // Arrange
        ArchRule architectureRule = methods()
                .that()
                .areDeclaredInClassesThat()
                .resideInAPackage(SEMANTICS_PACKAGE)
                .and()
                .haveNameMatching("declare.*|createSubroutineScope|includeStandardLibrary")
                .should()
                .onlyBeCalled()
                .byClassesThat()
                .resideInAPackage(SEMANTICS_PACKAGE);

        // Act
        EvaluationResult evaluation = architectureRule.evaluate(productionClasses);

        // Assert
        assertThat(evaluation.hasViolation())
                .as(evaluation.getFailureReport().toString())
                .isFalse();
    }

    @Test
    @DisplayName("Semantic visitors and diagnostic collection remain internal to semantic analysis")
    void semanticCheckingHelpersRemainInternal() {
        // Arrange
        ArchRule architectureRule = noClasses()
                .that()
                .resideOutsideOfPackage(SEMANTICS_PACKAGE)
                .should()
                .dependOnClassesThat()
                .resideInAnyPackage(
                        ROOT_PACKAGE + ".nand2tetris.domain.compiler.jack.analysis.semantics.visitors..",
                        ROOT_PACKAGE + ".nand2tetris.domain.compiler.jack.analysis.semantics.diagnostics..");

        // Act
        EvaluationResult evaluation = architectureRule.evaluate(productionClasses);

        // Assert
        assertThat(evaluation.hasViolation())
                .as(evaluation.getFailureReport().toString())
                .isFalse();
    }

    @Test
    @DisplayName("AST nodes and their sealed interfaces belong to the nodes package")
    void astNodesBelongToNodesPackage() {
        // Arrange
        ArchRule architectureRule = classes()
                .that()
                .areAssignableTo(AstNode.class)
                .should()
                .resideInAPackage(ROOT_PACKAGE + ".nand2tetris.domain.model.jack.ast.nodes");

        // Act
        EvaluationResult evaluation = architectureRule.evaluate(productionClasses);

        // Assert
        assertThat(evaluation.hasViolation())
                .as(evaluation.getFailureReport().toString())
                .isFalse();
    }

    @Test
    @DisplayName("AST enums belong to types and remain independent of node structure")
    void astEnumsBelongToIndependentTypesPackage() {
        // Arrange
        ArchRule architectureRule = classes()
                .that()
                .resideInAPackage(ROOT_PACKAGE + ".nand2tetris.domain.model.jack.ast..")
                .and()
                .areEnums()
                .should()
                .resideInAPackage(ROOT_PACKAGE + ".nand2tetris.domain.model.jack.ast.types")
                .andShould()
                .onlyDependOnClassesThat()
                .resideInAnyPackage(ROOT_PACKAGE + ".nand2tetris.domain.model.jack.ast.types", "java..");

        // Act
        EvaluationResult evaluation = architectureRule.evaluate(productionClasses);

        // Assert
        assertThat(evaluation.hasViolation())
                .as(evaluation.getFailureReport().toString())
                .isFalse();
    }

    @Test
    @DisplayName("Symbol tables and scopes remain independent of parse trees and diagnostics")
    void symbolTablesAndScopesRemainIndependentOfParseTreeNodes() {
        // Arrange
        ArchRule architectureRule = noClasses()
                .that()
                .resideInAPackage(ROOT_PACKAGE + ".nand2tetris.domain.compiler.jack.analysis.semantics.symbols..")
                .should()
                .dependOnClassesThat()
                .resideInAnyPackage(
                        "org.antlr..",
                        SYNTAX_PACKAGE,
                        ROOT_PACKAGE + ".nand2tetris.domain.compiler.jack.analysis.semantics.visitors..",
                        ROOT_PACKAGE + ".nand2tetris.domain.compiler.jack.analysis.semantics.diagnostics..",
                        ROOT_PACKAGE + ".nand2tetris.domain.model.diagnostic..",
                        ROOT_PACKAGE + ".shared.domain.model.source..",
                        ROOT_PACKAGE + ".nand2tetris.domain.model.jack.ast..");

        // Act
        EvaluationResult evaluation = architectureRule.evaluate(productionClasses);

        // Assert
        assertThat(evaluation.hasViolation())
                .as(evaluation.getFailureReport().toString())
                .isFalse();
    }

    @BeforeAll
    static void importProductionClasses() {
        productionClasses = new ClassFileImporter()
                .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
                .importPackages(ROOT_PACKAGE);
    }

    @Test
    @DisplayName("Jack symbols are independent of AST models")
    void symbolsRemainIndependentOfAst() {
        // Arrange
        ArchRule architectureRule = noClasses()
                .that()
                .resideInAPackage(ROOT_PACKAGE + ".nand2tetris.domain.model.jack.symbol..")
                .should()
                .dependOnClassesThat()
                .resideInAPackage(ROOT_PACKAGE + ".nand2tetris.domain.model.jack.ast..");

        // Act
        EvaluationResult evaluation = architectureRule.evaluate(productionClasses);

        // Assert
        assertThat(evaluation.hasViolation())
                .as(evaluation.getFailureReport().toString())
                .isFalse();
    }

    @Test
    @DisplayName("Parse-tree semantic checking uses independent symbols without AST models")
    void semanticCheckingRemainsBeforeAstConstruction() {
        // Arrange
        ArchRule architectureRule = noClasses()
                .that()
                .resideInAPackage(SEMANTICS_PACKAGE)
                .should()
                .dependOnClassesThat()
                .resideInAPackage(ROOT_PACKAGE + ".nand2tetris.domain.model.jack.ast..");

        // Act
        EvaluationResult evaluation = architectureRule.evaluate(productionClasses);

        // Assert
        assertThat(evaluation.hasViolation())
                .as(evaluation.getFailureReport().toString())
                .isFalse();
    }

    @Test
    @DisplayName("Jack AST and symbols contain no source locations or diagnostics")
    void astAndSymbolsRemainIndependentOfSourceMetadata() {
        // Arrange
        ArchRule architectureRule = noClasses()
                .that()
                .resideInAnyPackage(
                        ROOT_PACKAGE + ".nand2tetris.domain.model.jack.ast..",
                        ROOT_PACKAGE + ".nand2tetris.domain.model.jack.symbol..")
                .should()
                .dependOnClassesThat()
                .resideInAnyPackage(
                        ROOT_PACKAGE + ".shared.domain.model.source..",
                        ROOT_PACKAGE + ".nand2tetris.domain.model.diagnostic..");

        // Act
        EvaluationResult evaluation = architectureRule.evaluate(productionClasses);

        // Assert
        assertThat(evaluation.hasViolation())
                .as(evaluation.getFailureReport().toString())
                .isFalse();
    }

    @Test
    @DisplayName("Jack AST and symbols do not depend on the compiler implementation")
    void astAndSymbolsRemainIndependentOfJackCompiler() {
        // Arrange
        ArchRule architectureRule = noClasses()
                .that()
                .resideInAnyPackage(
                        ROOT_PACKAGE + ".nand2tetris.domain.model.jack.ast..",
                        ROOT_PACKAGE + ".nand2tetris.domain.model.jack.symbol..")
                .should()
                .dependOnClassesThat()
                .resideInAPackage(JACK_PACKAGE);

        // Act
        EvaluationResult evaluation = architectureRule.evaluate(productionClasses);

        // Assert
        assertThat(evaluation.hasViolation())
                .as(evaluation.getFailureReport().toString())
                .isFalse();
    }

    @Test
    @DisplayName("Domain outside compiler implementations only depends on Domain, Java and Lombok")
    void domainClassesHaveNoOuterLayerDependencies() {
        // Arrange
        ArchRule architectureRule = classes()
                .that()
                .resideInAPackage(DOMAIN_PACKAGE)
                .and()
                .resideOutsideOfPackages(JACK_PACKAGE, PASCAL_COMPILER_PACKAGE)
                .and(OUTSIDE_PASCAL_PARSE_TREE_HANDLING)
                .should()
                .onlyDependOnClassesThat()
                .resideInAnyPackage(DOMAIN_PACKAGE, "java..", "lombok..");

        // Act
        EvaluationResult evaluation = architectureRule.evaluate(productionClasses);

        // Assert
        assertThat(evaluation.hasViolation())
                .as(evaluation.getFailureReport().toString())
                .isFalse();
    }

    @Test
    @DisplayName("Pascal parse tree handling only depends on Domain, ANTLR, Java and Lombok")
    void pascalParseTreeHandlingHasNoOuterLayerDependencies() {
        // Arrange
        ArchRule architectureRule = classes()
                .that(OUTSIDE_PASCAL_PARSE_TREE_HANDLING.negate())
                .should()
                .onlyDependOnClassesThat()
                .resideInAnyPackage(DOMAIN_PACKAGE, "org.antlr..", "java..", "lombok..");

        // Act
        EvaluationResult evaluation = architectureRule.evaluate(productionClasses);

        // Assert
        assertThat(evaluation.hasViolation())
                .as(evaluation.getFailureReport().toString())
                .isFalse();
    }

    @Test
    @DisplayName("Pascal compiler types depend on the observer contract without depending on trace collection")
    void pascalCompilerDoesNotDependOnTraceCollection() {
        // Arrange
        ArchRule architectureRule = noClasses()
                .that()
                .resideInAnyPackage(PASCAL_COMPILER_PACKAGE, ROOT_PACKAGE + ".pascal.domain.observation.compiler..")
                .should()
                .dependOnClassesThat()
                .resideInAnyPackage(
                        ROOT_PACKAGE + ".pascal.domain.observation.trace..",
                        ROOT_PACKAGE + ".shared.domain.model.trace..");

        // Act
        EvaluationResult evaluation = architectureRule.evaluate(productionClasses);

        // Assert
        assertThat(evaluation.hasViolation())
                .as(evaluation.getFailureReport().toString())
                .isFalse();
    }

    @Test
    @DisplayName("Application classes do not depend on Infrastructure or Presentation")
    void applicationClassesHaveNoOuterLayerDependencies() {
        // Arrange
        ArchRule architectureRule = classes()
                .that()
                .resideInAPackage(APPLICATION_PACKAGE)
                .should()
                .onlyDependOnClassesThat()
                .resideInAnyPackage(APPLICATION_PACKAGE, DOMAIN_PACKAGE, "java..", "lombok..");

        // Act
        EvaluationResult evaluation = architectureRule.evaluate(productionClasses);

        // Assert
        assertThat(evaluation.hasViolation())
                .as(evaluation.getFailureReport().toString())
                .isFalse();
    }

    @Test
    @DisplayName("Top-level Domain and Application service types end in Service")
    void serviceTypesHaveServiceSuffix() {
        // Arrange
        ArchRule architectureRule = classes()
                .that()
                .resideInAnyPackage(ROOT_PACKAGE + "..domain.service..", ROOT_PACKAGE + "..application.service..")
                .and()
                .areTopLevelClasses()
                .should()
                .haveSimpleNameEndingWith("Service");

        // Act
        EvaluationResult evaluation = architectureRule.evaluate(productionClasses);

        // Assert
        assertThat(evaluation.hasViolation())
                .as(evaluation.getFailureReport().toString())
                .isFalse();
    }

    @Test
    @DisplayName("Handwritten exceptions have an Exception suffix and a layer exception package")
    void exceptionsHaveExceptionSuffixAndLayerPackage() {
        // Arrange
        ArchRule architectureRule = classes()
                .that()
                .resideOutsideOfPackage(GENERATED_ANTLR_PACKAGE)
                .and()
                .areAssignableTo(Exception.class)
                .should()
                .haveSimpleNameEndingWith("Exception")
                .andShould()
                .resideInAnyPackage(EXCEPTION_PACKAGES)
                .allowEmptyShould(true);

        // Act
        EvaluationResult evaluation = architectureRule.evaluate(productionClasses);

        // Assert
        assertThat(evaluation.hasViolation())
                .as(evaluation.getFailureReport().toString())
                .isFalse();
    }

    @Test
    @DisplayName("Layer exception packages only contain exception types")
    void exceptionPackagesOnlyContainExceptions() {
        // Arrange
        ArchRule architectureRule = classes()
                .that()
                .resideInAnyPackage(EXCEPTION_PACKAGES)
                .should()
                .beAssignableTo(Exception.class)
                .allowEmptyShould(true);

        // Act
        EvaluationResult evaluation = architectureRule.evaluate(productionClasses);

        // Assert
        assertThat(evaluation.hasViolation())
                .as(evaluation.getFailureReport().toString())
                .isFalse();
    }

    @Test
    @DisplayName("Compiler core outside source observation does not depend on trace models")
    void compilerCoreDoesNotDependOnTraceModels() {
        // Arrange
        ArchRule architectureRule = noClasses()
                .that()
                .resideInAnyPackage(
                        ROOT_PACKAGE + ".nand2tetris.domain.model..",
                        ROOT_PACKAGE + ".shared.domain.model.source..",
                        ROOT_PACKAGE + ".nand2tetris.domain.service.jack..",
                        ROOT_PACKAGE + ".nand2tetris.domain.service.hack..",
                        ROOT_PACKAGE + ".nand2tetris.domain.service.binary..",
                        ROOT_PACKAGE + ".nand2tetris.domain.service.optimization..",
                        ROOT_PACKAGE + "..domain.compiler..",
                        ROOT_PACKAGE + ".nand2tetris.domain.service.vm..",
                        ROOT_PACKAGE + ".nand2tetris.domain.observation.compiler..")
                .and()
                .resideOutsideOfPackages(
                        AST_BUILDING_PACKAGE,
                        ROOT_PACKAGE + ".nand2tetris.domain.observation.compiler..",
                        ROOT_PACKAGE + ".nand2tetris.domain.model.fragment..")
                .should()
                .dependOnClassesThat()
                .resideInAnyPackage(
                        ROOT_PACKAGE + ".shared.domain.model.trace..",
                        ROOT_PACKAGE + ".shared.domain.service.trace..",
                        ROOT_PACKAGE + ".nand2tetris.domain.service.trace..",
                        ROOT_PACKAGE + ".nand2tetris.domain.observation.trace..");

        // Act
        EvaluationResult evaluation = architectureRule.evaluate(productionClasses);

        // Assert
        assertThat(evaluation.hasViolation())
                .as(evaluation.getFailureReport().toString())
                .isFalse();
    }

    @Test
    @DisplayName("Source observation does not depend on trace models or services")
    void sourceObservationDoesNotDependOnTrace() {
        // Arrange
        DescribedPredicate<JavaClass> traceDependencies = resideInAnyPackage(
                ROOT_PACKAGE + ".shared.domain.model.trace..",
                ROOT_PACKAGE + ".shared.domain.service.trace..",
                ROOT_PACKAGE + ".nand2tetris.domain.service.trace..",
                ROOT_PACKAGE + ".nand2tetris.domain.observation.trace..");
        ArchRule architectureRule = noClasses()
                .that()
                .resideInAnyPackage(AST_BUILDING_PACKAGE, ROOT_PACKAGE + ".nand2tetris.domain.observation.compiler..")
                .should()
                .dependOnClassesThat(traceDependencies);

        // Act
        EvaluationResult evaluation = architectureRule.evaluate(productionClasses);

        // Assert
        assertThat(evaluation.hasViolation())
                .as(evaluation.getFailureReport().toString())
                .isFalse();
    }

    @Test
    @DisplayName("VM models depend only on VM values, Java and Lombok")
    void vmModelsRemainIndependentOfCompilerPhases() {
        // Arrange
        ArchRule architectureRule = classes()
                .that()
                .resideInAPackage(ROOT_PACKAGE + ".nand2tetris.domain.model.vm..")
                .should()
                .onlyDependOnClassesThat()
                .resideInAnyPackage(ROOT_PACKAGE + ".nand2tetris.domain.model.vm..", "java..", "lombok..");

        // Act
        EvaluationResult evaluation = architectureRule.evaluate(productionClasses);

        // Assert
        assertThat(evaluation.hasViolation())
                .as(evaluation.getFailureReport().toString())
                .isFalse();
    }

    @Test
    @DisplayName("VM text rendering depends on VM values without reading ASTs or parser state")
    void vmRenderingRemainsIndependentOfEarlierCompilerPhases() {
        // Arrange
        ArchRule architectureRule = classes()
                .that()
                .haveFullyQualifiedName(ROOT_PACKAGE + ".nand2tetris.domain.service.vm.VmTextRenderingService")
                .should()
                .onlyDependOnClassesThat()
                .resideInAnyPackage(
                        ROOT_PACKAGE + ".nand2tetris.domain.service.vm..",
                        ROOT_PACKAGE + ".nand2tetris.domain.model.vm..",
                        ROOT_PACKAGE + ".shared.domain.model.source..",
                        ROOT_PACKAGE + ".nand2tetris.domain.observation.compiler..",
                        "java..",
                        "lombok..");

        // Act
        EvaluationResult evaluation = architectureRule.evaluate(productionClasses);

        // Assert
        assertThat(evaluation.hasViolation())
                .as(evaluation.getFailureReport().toString())
                .isFalse();
    }

    @Test
    @DisplayName("Transport DTOs are not declared in Application")
    void applicationDoesNotDeclareTransportDtos() {
        // Arrange
        ArchRule architectureRule = noClasses()
                .that()
                .resideInAPackage(APPLICATION_PACKAGE)
                .should()
                .haveSimpleNameEndingWith("Dto");

        // Act
        EvaluationResult evaluation = architectureRule.evaluate(productionClasses);

        // Assert
        assertThat(evaluation.hasViolation())
                .as(evaluation.getFailureReport().toString())
                .isFalse();
    }

    @Test
    @DisplayName("Requests are used only as direct controller method parameters")
    void requestsAreUsedOnlyAsDirectControllerParameters() {
        // Arrange
        ArchRule controllerConsumers = classes()
                .that(DescribedPredicate.describe("backend request types", OnionArchitectureTest::isRequest))
                .should()
                .onlyHaveDependentClassesThat(
                        DescribedPredicate.describe("controllers", OnionArchitectureTest::isController));
        ArchRule directParameters = classes()
                .should(new ArchCondition<JavaClass>("use requests only as direct controller parameters") {
                    @Override
                    public void check(JavaClass owner, ConditionEvents events) {
                        owner.getFields()
                                .forEach(field -> rejectNestedRequest(field.getType(), field.getDescription(), events));
                        owner.getSuperclass()
                                .ifPresent(type -> rejectNestedRequest(type, owner.getDescription(), events));
                        owner.getInterfaces()
                                .forEach(type -> rejectNestedRequest(type, owner.getDescription(), events));
                        owner.getTypeParameters()
                                .forEach(type -> rejectNestedRequest(type, owner.getDescription(), events));
                        owner.getCodeUnits().forEach(codeUnit -> checkRequestSignature(codeUnit, events));
                    }
                });

        // Act
        EvaluationResult evaluation =
                CompositeArchRule.of(controllerConsumers).and(directParameters).evaluate(productionClasses);

        // Assert
        assertThat(evaluation.hasViolation())
                .as(evaluation.getFailureReport().toString())
                .isFalse();
    }

    /**
     * Checks each signature position separately so a valid parameter cannot hide an invalid return.
     */
    private static void checkRequestSignature(JavaCodeUnit codeUnit, ConditionEvents events) {
        String description = codeUnit.getDescription();
        rejectNestedRequest(codeUnit.getReturnType(), description + " return type", events);
        codeUnit.getTypeParameters().forEach(type -> rejectNestedRequest(type, description, events));
        codeUnit.getThrowsClause()
                .forEach(declaration -> rejectNestedRequest(declaration.getRawType(), description, events));
        for (JavaType parameterType : codeUnit.getParameterTypes()) {
            if (codeUnit instanceof JavaMethod
                    && isController(codeUnit.getOwner())
                    && parameterType instanceof JavaClass
                    && isRequest(parameterType.toErasure())) {
                continue;
            }
            rejectNestedRequest(parameterType, description + " parameter type", events);
        }
    }

    /**
     * Traverses generic bounds and array components as well as ordinary field and parameter types.
     */
    private static void rejectNestedRequest(JavaType type, String owner, ConditionEvents events) {
        for (JavaClass involvedType : type.getAllInvolvedRawTypes()) {
            if (isRequest(involvedType)) {
                events.add(SimpleConditionEvent.violated(
                        type,
                        owner
                                + " uses request type <"
                                + involvedType.getName()
                                + "> outside a direct controller parameter"));
            }
        }
    }

    /** Includes misplaced request types while excluding framework types such as WebRequest. */
    private static boolean isRequest(JavaClass type) {
        return type.getPackageName().startsWith(ROOT_PACKAGE + ".")
                && type.getSimpleName().endsWith("Request");
    }

    /** Supports both Spring MVC controllers and composed annotations such as RestController. */
    private static boolean isController(JavaClass type) {
        return type.isAnnotatedWith(Controller.class) || type.isMetaAnnotatedWith(Controller.class);
    }

    @Test
    @DisplayName("Presentation DTOs do not depend on Domain types")
    void presentationDtosDoNotDependOnDomain() {
        // Arrange
        ArchRule architectureRule = noClasses()
                .that()
                .resideInAPackage(ROOT_PACKAGE + "..presentation.dto..")
                .should()
                .dependOnClassesThat()
                .resideInAPackage(DOMAIN_PACKAGE);

        // Act
        EvaluationResult evaluation = architectureRule.evaluate(productionClasses);

        // Assert
        assertThat(evaluation.hasViolation())
                .as(evaluation.getFailureReport().toString())
                .isFalse();
    }

    @Test
    @DisplayName("Presentation owns transport mapping and does not depend on Infrastructure or Config")
    void presentationDoesNotDependOnInfrastructureOrConfig() {
        // Arrange
        ArchRule architectureRule = noClasses()
                .that()
                .resideInAPackage(PRESENTATION_PACKAGE)
                .should()
                .dependOnClassesThat()
                .resideInAnyPackage(INFRASTRUCTURE_PACKAGE, CONFIG_PACKAGE);

        // Act
        EvaluationResult evaluation = architectureRule.evaluate(productionClasses);

        // Assert
        assertThat(evaluation.hasViolation())
                .as(evaluation.getFailureReport().toString())
                .isFalse();
    }

    @Test
    @DisplayName("Config wires Application and Domain without depending on Presentation")
    void configDoesNotDependOnPresentation() {
        // Arrange
        ArchRule architectureRule = noClasses()
                .that()
                .resideInAPackage(CONFIG_PACKAGE)
                .should()
                .dependOnClassesThat()
                .resideInAPackage(PRESENTATION_PACKAGE);

        // Act
        EvaluationResult evaluation = architectureRule.evaluate(productionClasses);

        // Assert
        assertThat(evaluation.hasViolation())
                .as(evaluation.getFailureReport().toString())
                .isFalse();
    }

    @Test
    @DisplayName("Infrastructure does not depend on the Presentation contract")
    void infrastructureDoesNotDependOnPresentation() {
        // Arrange
        ArchRule architectureRule = noClasses()
                .that()
                .resideInAPackage(INFRASTRUCTURE_PACKAGE)
                .should()
                .dependOnClassesThat()
                .resideInAPackage(PRESENTATION_PACKAGE)
                .allowEmptyShould(true);

        // Act
        EvaluationResult evaluation = architectureRule.evaluate(productionClasses);

        // Assert
        assertThat(evaluation.hasViolation())
                .as(evaluation.getFailureReport().toString())
                .isFalse();
    }

    @Test
    @DisplayName("ANTLR runtime and generated types stay inside the compiler phases")
    void antlrTypesRemainInCompilerPhases() {
        // Arrange
        ArchRule architectureRule = noClasses()
                .that()
                .resideOutsideOfPackages(
                        SYNTAX_PACKAGE, SEMANTICS_PACKAGE, AST_BUILDING_PACKAGE, PASCAL_COMPILER_PACKAGE)
                .and(OUTSIDE_PASCAL_PARSE_TREE_HANDLING)
                .should()
                .dependOnClassesThat()
                .resideInAnyPackage("org.antlr..", GENERATED_ANTLR_PACKAGE, PASCAL_GENERATED_PACKAGE);

        // Act
        EvaluationResult evaluation = architectureRule.evaluate(productionClasses);

        // Assert
        assertThat(evaluation.hasViolation())
                .as(evaluation.getFailureReport().toString())
                .isFalse();
    }

    @Test
    @DisplayName("Jack compilation only depends on Domain, ANTLR, Java and Lombok")
    void jackCompilationHasNoOuterLayerDependencies() {
        // Arrange
        ArchRule architectureRule = classes()
                .that()
                .resideInAPackage(JACK_PACKAGE)
                .should()
                .onlyDependOnClassesThat()
                .resideInAnyPackage(DOMAIN_PACKAGE, "org.antlr..", "java..", "lombok..");

        // Act
        EvaluationResult evaluation = architectureRule.evaluate(productionClasses);

        // Assert
        assertThat(evaluation.hasViolation())
                .as(evaluation.getFailureReport().toString())
                .isFalse();
    }

    @Test
    @DisplayName("Stups compilation only depends on Domain, ANTLR, StringTemplate and Java")
    void stupsCompilationHasNoOuterLayerDependencies() {
        // Arrange
        ArchRule architectureRule = classes()
                .that()
                .resideInAPackage(PASCAL_COMPILER_PACKAGE)
                .should()
                .onlyDependOnClassesThat()
                .resideInAnyPackage(DOMAIN_PACKAGE, "org.antlr..", "org.stringtemplate..", "java..", "lombok..");

        // Act
        EvaluationResult evaluation = architectureRule.evaluate(productionClasses);

        // Assert
        assertThat(evaluation.hasViolation())
                .as(evaluation.getFailureReport().toString())
                .isFalse();
    }

    @Test
    @DisplayName("Parsed compiler phases remain internal to Jack analysis and Config")
    void compilerPhasesRemainInternal() {
        // Arrange
        ArchRule architectureRule = noClasses()
                .that()
                .resideOutsideOfPackages(JACK_PACKAGE, CONFIG_PACKAGE)
                .should()
                .dependOnClassesThat()
                .resideInAnyPackage(SYNTAX_PACKAGE, SEMANTICS_PACKAGE, AST_BUILDING_PACKAGE);

        // Act
        EvaluationResult evaluation = architectureRule.evaluate(productionClasses);

        // Assert
        assertThat(evaluation.hasViolation())
                .as(evaluation.getFailureReport().toString())
                .isFalse();
    }

    @Test
    @DisplayName("Compiler algorithms do not depend on orchestration or rendering services")
    void compilerAlgorithmsRemainIndependentOfServices() {
        // Arrange
        ArchRule architectureRule = noClasses()
                .that()
                .resideInAPackage(ROOT_PACKAGE + "..domain.compiler..")
                .should()
                .dependOnClassesThat()
                .resideInAPackage(ROOT_PACKAGE + "..domain.service..");

        // Act
        EvaluationResult evaluation = architectureRule.evaluate(productionClasses);

        // Assert
        assertThat(evaluation.hasViolation())
                .as(evaluation.getFailureReport().toString())
                .isFalse();
    }

    @Test
    @DisplayName("Compiler services do not call other compiler stages")
    void compilerServicesStayWithinOneStage() {
        // Arrange
        String servicePackage = ROOT_PACKAGE + "..domain.service..";
        ArchCondition<JavaClass> ownStage = new ArchCondition<>("depend on no other compiler service") {
            @Override
            public void check(JavaClass stage, ConditionEvents events) {
                for (Dependency dependency : stage.getDirectDependenciesFromSelf()) {
                    JavaClass target = dependency.getTargetClass();
                    if (target.getSimpleName().endsWith("CompilerService") && !target.equals(stage)) {
                        events.add(SimpleConditionEvent.violated(stage, dependency.getDescription()));
                    }
                }
            }
        };
        ArchRule rule = classes()
                .that()
                .resideInAPackage(servicePackage)
                .and()
                .haveSimpleNameEndingWith("CompilerService")
                .should(ownStage);

        // Act
        EvaluationResult evaluation = rule.evaluate(productionClasses);

        // Assert
        assertThat(evaluation.hasViolation())
                .as(evaluation.getFailureReport().toString())
                .isFalse();
    }

    @Test
    @DisplayName("Application calls complete compilation entry points instead of individual compiler algorithms")
    void applicationDoesNotBypassCompleteCompilation() {
        // Arrange
        ArchRule architectureRule = noClasses()
                .that()
                .resideInAPackage(APPLICATION_PACKAGE)
                .should()
                .dependOnClassesThat(resideInAnyPackage(ROOT_PACKAGE + "..domain.compiler..")
                        .and(DescribedPredicate.describe(
                                "other than the complete Pascal compiler",
                                type -> !type.getName().equals(StupsPascalCompiler.class.getName()))));

        // Act
        EvaluationResult evaluation = architectureRule.evaluate(productionClasses);

        // Assert
        assertThat(evaluation.hasViolation())
                .as(evaluation.getFailureReport().toString())
                .isFalse();
    }

    @Test
    @DisplayName("Application does not invoke compiler observation callbacks")
    void applicationDoesNotEmitCompilerObservations() {
        // Arrange
        ArchRule architectureRule = noClasses()
                .that()
                .resideInAPackage(APPLICATION_PACKAGE)
                .should()
                .callMethodWhere(DescribedPredicate.describe(
                        "invoke a compiler observation callback",
                        methodCall -> (methodCall.getTargetOwner().isAssignableTo(CompilationObserver.class)
                                        || methodCall.getTargetOwner().isAssignableTo(PascalCompilationObserver.class))
                                && !methodCall.getTarget().getName().equals("assembleCompilationObservations")));

        // Act
        EvaluationResult evaluation = architectureRule.evaluate(productionClasses);

        // Assert
        assertThat(evaluation.hasViolation())
                .as(evaluation.getFailureReport().toString())
                .isFalse();
    }

    @Test
    @DisplayName("Config may wire compiler phase entry points without accessing phase details")
    void configOnlyDependsOnCompilerPhaseEntryPoints() {
        // Arrange
        DescribedPredicate<JavaClass> phaseEntryPoints = DescribedPredicate.describe(
                "compiler phase entry points",
                type -> type.getName().equals(JackSourceParser.class.getName())
                        || type.getName().equals(JackSemanticAnalyzer.class.getName())
                        || type.getName().equals(JackAstBuilder.class.getName())
                        || type.getName().equals(VmCompiler.class.getName()));
        DescribedPredicate<JavaClass> internalPhaseTypes = resideInAnyPackage(
                        SYNTAX_PACKAGE, SEMANTICS_PACKAGE, AST_BUILDING_PACKAGE, VM_GENERATION_PACKAGE)
                .and(phaseEntryPoints.negate());
        ArchRule architectureRule =
                noClasses().that().resideInAPackage(CONFIG_PACKAGE).should().dependOnClassesThat(internalPhaseTypes);

        // Act
        EvaluationResult evaluation = architectureRule.evaluate(productionClasses);

        // Assert
        assertThat(evaluation.hasViolation())
                .as(evaluation.getFailureReport().toString())
                .isFalse();
    }

    @Test
    @DisplayName("The AST compiler coordinates phases without depending on visitors")
    void astCompilerDoesNotDependOnVisitors() {
        // Arrange
        ArchRule architectureRule = noClasses()
                .that()
                .haveFullyQualifiedName(ROOT_PACKAGE + ".nand2tetris.domain.compiler.jack.JackCompiler")
                .should()
                .dependOnClassesThat()
                .areAssignableTo(ParseTreeVisitor.class);

        // Act
        EvaluationResult evaluation = architectureRule.evaluate(productionClasses);

        // Assert
        assertThat(evaluation.hasViolation())
                .as(evaluation.getFailureReport().toString())
                .isFalse();
    }

    @Test
    @DisplayName("Jack VM generation depends only on checked ASTs, symbols, VM values, Java and Lombok")
    void vmGenerationUsesOnlyCheckedCompilerValues() {
        // Arrange
        ArchRule architectureRule = classes()
                .that()
                .resideInAPackage(VM_GENERATION_PACKAGE)
                .should()
                .onlyDependOnClassesThat()
                .resideInAnyPackage(
                        VM_GENERATION_PACKAGE,
                        ROOT_PACKAGE + ".nand2tetris.domain.observation.compiler..",
                        ROOT_PACKAGE + ".nand2tetris.domain.model.jack.ast..",
                        ROOT_PACKAGE + ".nand2tetris.domain.model.jack.symbol..",
                        ROOT_PACKAGE + ".nand2tetris.domain.model.vm..",
                        "java..",
                        "lombok..");

        // Act
        EvaluationResult evaluation = architectureRule.evaluate(productionClasses);

        // Assert
        assertThat(evaluation.hasViolation())
                .as(evaluation.getFailureReport().toString())
                .isFalse();
    }

    @Test
    @DisplayName("Jack analysis does not invoke VM generation")
    void earlierPhasesRemainIndependentOfVmGeneration() {
        // Arrange
        ArchRule architectureRule = noClasses()
                .that()
                .resideInAPackage(ANALYSIS_PACKAGE)
                .should()
                .dependOnClassesThat()
                .resideInAPackage(VM_GENERATION_PACKAGE);

        // Act
        EvaluationResult evaluation = architectureRule.evaluate(productionClasses);

        // Assert
        assertThat(evaluation.hasViolation())
                .as(evaluation.getFailureReport().toString())
                .isFalse();
    }

    @Test
    @DisplayName("VM generation is accessed only by its own package, compiler services or Config")
    void vmGenerationRemainsInsideCompilerBoundaries() {
        // Arrange
        ArchRule architectureRule = noClasses()
                .that()
                .resideOutsideOfPackages(
                        VM_GENERATION_PACKAGE, ROOT_PACKAGE + ".nand2tetris.domain.service.vm..", CONFIG_PACKAGE)
                .should()
                .dependOnClassesThat()
                .resideInAPackage(VM_GENERATION_PACKAGE);

        // Act
        EvaluationResult evaluation = architectureRule.evaluate(productionClasses);

        // Assert
        assertThat(evaluation.hasViolation())
                .as(evaluation.getFailureReport().toString())
                .isFalse();
    }

    @Test
    @DisplayName("Syntax has no dependency on semantic analysis, symbols or AST construction")
    void syntaxRemainsIndependentOfLaterPhases() {
        // Arrange
        ArchRule architectureRule = noClasses()
                .that()
                .resideInAPackage(SYNTAX_PACKAGE)
                .should()
                .dependOnClassesThat()
                .resideInAnyPackage(
                        SEMANTICS_PACKAGE,
                        AST_BUILDING_PACKAGE,
                        ROOT_PACKAGE + ".nand2tetris.domain.model.jack.ast..",
                        ROOT_PACKAGE + ".nand2tetris.domain.model.jack.symbol..");

        // Act
        EvaluationResult evaluation = architectureRule.evaluate(productionClasses);

        // Assert
        assertThat(evaluation.hasViolation())
                .as(evaluation.getFailureReport().toString())
                .isFalse();
    }

    @Test
    @DisplayName("Semantic analysis cannot invoke AST construction")
    void semanticsRemainsIndependentOfAstConstruction() {
        // Arrange
        ArchRule architectureRule = noClasses()
                .that()
                .resideInAPackage(SEMANTICS_PACKAGE)
                .should()
                .dependOnClassesThat()
                .resideInAPackage(AST_BUILDING_PACKAGE);

        // Act
        EvaluationResult evaluation = architectureRule.evaluate(productionClasses);

        // Assert
        assertThat(evaluation.hasViolation())
                .as(evaluation.getFailureReport().toString())
                .isFalse();
    }

    @Test
    @DisplayName("AST construction uses stored symbols without rerunning parsing or semantic validation")
    void astConstructionDoesNotRepeatEarlierPhases() {
        // Arrange
        ArchRule architectureRule = noClasses()
                .that()
                .resideInAPackage(AST_BUILDING_PACKAGE)
                .should()
                .dependOnClassesThat()
                .haveNameMatching(".*\\.(JackSourceParser|JackSemanticAnalyzer|JackSemanticVisitor)");

        // Act
        EvaluationResult evaluation = architectureRule.evaluate(productionClasses);

        // Assert
        assertThat(evaluation.hasViolation())
                .as(evaluation.getFailureReport().toString())
                .isFalse();
    }

    @Test
    @DisplayName("Handwritten Jack ANTLR visitors have a Visitor suffix")
    void visitorsHaveVisitorSuffix() {
        // Arrange
        ArchRule architectureRule = classes()
                .that()
                .resideOutsideOfPackages(GENERATED_ANTLR_PACKAGE, STUPS_SOURCE_PACKAGE)
                .and()
                .areAssignableTo(ParseTreeVisitor.class)
                .should()
                .haveSimpleNameEndingWith("Visitor");

        // Act
        EvaluationResult evaluation = architectureRule.evaluate(productionClasses);

        // Assert
        assertThat(evaluation.hasViolation())
                .as(evaluation.getFailureReport().toString())
                .isFalse();
    }

    @Test
    @DisplayName("Syntax listeners and standard-library definitions are package-private")
    void phaseHelpersRemainPackagePrivate() {
        // Arrange
        ArchRule architectureRule = classes()
                .that()
                .resideInAPackage(JACK_PACKAGE)
                .and()
                .haveNameMatching(".*\\.(JackSyntaxErrorListener|JackStandardLibrary)")
                .should()
                .notBePublic();

        // Act
        EvaluationResult evaluation = architectureRule.evaluate(productionClasses);

        // Assert
        assertThat(evaluation.hasViolation())
                .as(evaluation.getFailureReport().toString())
                .isFalse();
    }

    @Test
    @DisplayName("AST visitors remain internal to AST construction")
    void astVisitorsRemainInternal() {
        // Arrange
        ArchRule architectureRule = noClasses()
                .that()
                .resideOutsideOfPackage(AST_BUILDING_PACKAGE)
                .should()
                .dependOnClassesThat()
                .resideInAPackage(ROOT_PACKAGE + ".nand2tetris.domain.compiler.jack.analysis.ast.visitors..");

        // Act
        EvaluationResult evaluation = architectureRule.evaluate(productionClasses);

        // Assert
        assertThat(evaluation.hasViolation())
                .as(evaluation.getFailureReport().toString())
                .isFalse();
    }
}
