package dev.yazzin.backend.nand2tetris.domain.compiler.hack;

import dev.yazzin.backend.nand2tetris.domain.model.hack.HackInstruction;
import dev.yazzin.backend.nand2tetris.domain.model.hack.VmHackMapping;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

/** Validates one VM-to-Hack mapping and creates Hack instructions for matching VM operands. */
final class MappingTemplate {
    private static final Pattern PLACEHOLDER_PATTERN = Pattern.compile("\\{([A-Za-z][A-Za-z0-9]*)\\}");
    private static final String CLASS_PARAMETER = "{class}";
    private final List<String> vmPatternTokens;
    private final List<String> hackTemplateLines;
    private final Set<String> templateDefinedLabels;
    private final HackInstructionParser hackInstructionParser = new HackInstructionParser();

    /** Rejects unknown parameters and invalid assembly before any VM instruction is translated. */
    MappingTemplate(VmHackMapping mapping) {
        // Validate the VM pattern and collect its declared parameters.
        vmPatternTokens = List.of(mapping.vm().strip().split("\\s+"));
        validateVmPattern();
        Set<String> declaredVmParameters = collectDeclaredVmParameters();

        // Normalize the Hack lines and reject an empty template.
        hackTemplateLines = mapping.hack().stream()
                .map(this::normalizeHackTemplateLine)
                .filter(line -> !line.isEmpty())
                .toList();
        if (hackTemplateLines.isEmpty()) {
            throw new IllegalArgumentException("Empty Hack mapping: " + mapping.vm());
        }

        // Check Hack lines against VM parameters and the static class parameter.
        validateHackTemplate(mapping.hack(), declaredVmParameters);

        // Collect template labels before checking references to allow forward jumps.
        templateDefinedLabels = collectTemplateDefinedLabels();

        // Check A-instructions against template labels and predefined symbols.
        validateHackAddressReferences();
    }

    /** Collects the distinct parameters declared by the VM pattern. */
    private Set<String> collectDeclaredVmParameters() {
        Set<String> declaredVmParameters = new HashSet<>();
        for (String vmPatternToken : vmPatternTokens) {
            if (!isVmParameter(vmPatternToken)) {
                continue;
            }
            if (vmPatternToken.equals(CLASS_PARAMETER)) {
                throw new IllegalArgumentException("Reserved VM parameter: " + CLASS_PARAMETER);
            }
            if (declaredVmParameters.contains(vmPatternToken)) {
                throw new IllegalArgumentException("Repeated VM parameter: " + vmPatternToken);
            }
            declaredVmParameters.add(vmPatternToken);
        }
        return declaredVmParameters;
    }

    /** Removes comments and whitespace so Hack instructions use a consistent format. */
    private String normalizeHackTemplateLine(String originalHackTemplateLine) {
        return originalHackTemplateLine.split("//", 2)[0].replaceAll("\\s+", "");
    }

    /** Checks Hack lines against VM parameters, the class parameter and Hack syntax. */
    private void validateHackTemplate(List<String> originalHackTemplateLines, Set<String> declaredVmParameters) {
        for (String originalHackTemplateLine : originalHackTemplateLines) {
            String hackTemplateLine = normalizeHackTemplateLine(originalHackTemplateLine);
            if (hackTemplateLine.isEmpty()) {
                continue;
            }
            validateHackInstructionSyntax(hackTemplateLine, originalHackTemplateLine, declaredVmParameters);
        }
    }

    /**
     * Allows all VM variants while keeping operand placeholders in their actual operand positions.
     */
    private void validateVmPattern() {
        // Each VM command has a fixed number and kind of operands.
        String command = vmPatternTokens.getFirst();
        boolean valid = switch (command) {
            case "push", "pop" -> isValidMemoryPattern();
            case "label", "goto", "if-goto" -> vmPatternTokens.size() == 2 && isVmParameter(vmPatternTokens.get(1));
            case "function", "call" ->
                vmPatternTokens.size() == 3
                        && isVmParameter(vmPatternTokens.get(1))
                        && isVmParameter(vmPatternTokens.get(2));
            default ->
                vmPatternTokens.size() == 1
                        && Set.of("add", "sub", "neg", "and", "or", "not", "eq", "lt", "gt", "return")
                                .contains(command);
        };

        if (!valid) {
            throw new IllegalArgumentException("Invalid VM mapping pattern: " + String.join(" ", vmPatternTokens));
        }
    }

    /** Splits pointer 0 and 1 into fixed variants. Other segments bind their numeric operand. */
    private boolean isValidMemoryPattern() {
        // Memory commands require a segment and an index.
        if (vmPatternTokens.size() != 3) {
            return false;
        }
        String segment = vmPatternTokens.get(1);
        if (!Set.of("constant", "local", "argument", "this", "that", "temp", "pointer", "static")
                .contains(segment)) {
            return false;
        }

        // Constants are values and cannot be assigned to by pop.
        if (vmPatternTokens.getFirst().equals("pop") && segment.equals("constant")) {
            return false;
        }

        // Pointer indices select different templates. Other indices use parameters.
        return segment.equals("pointer")
                ? Set.of("0", "1").contains(vmPatternTokens.get(2))
                : isVmParameter(vmPatternTokens.get(2));
    }

    /** Checks one Hack line and its permitted VM and class parameters. */
    private void validateHackInstructionSyntax(
            String hackTemplateLine, String originalHackTemplateLine, Set<String> declaredVmParameters) {
        // VM parameters supply operands. The class parameter identifies static storage.
        PLACEHOLDER_PATTERN.matcher(hackTemplateLine).results().forEach(hackPlaceholderMatch -> {
            String hackPlaceholder = hackPlaceholderMatch.group();
            if (hackPlaceholder.equals(CLASS_PARAMETER)) {
                validateClassPlaceholder(hackTemplateLine);
                return;
            }
            if (!declaredVmParameters.contains(hackPlaceholder)) {
                throw new IllegalArgumentException("Undeclared mapping parameter: " + hackPlaceholder);
            }
        });

        // Use a valid symbol to check syntax before the VM operand values are known.
        String hackLineWithSampleParameters =
                PLACEHOLDER_PATTERN.matcher(hackTemplateLine).replaceAll("PARAMETER");
        try {
            hackInstructionParser.parse(hackLineWithSampleParameters);
        } catch (IllegalArgumentException exception) {
            throw new IllegalArgumentException("Invalid Hack template line: " + originalHackTemplateLine, exception);
        }
    }

    /** Restricts the class placeholder to the current module's static variable address. */
    private void validateClassPlaceholder(String hackTemplateLine) {
        if (vmPatternTokens.size() != 3
                || !vmPatternTokens.get(1).equals("static")
                || !hackTemplateLine.equals("@" + CLASS_PARAMETER + "." + vmPatternTokens.get(2))) {
            throw new IllegalArgumentException("Class parameter must identify a static variable address");
        }
    }

    /** Collects labels written directly in the template for address validation and unique naming. */
    private Set<String> collectTemplateDefinedLabels() {
        // Labels supplied by VM operands keep their original names.
        List<String> templateLabelDefinitions = hackTemplateLines.stream()
                .filter(hackTemplateLine -> hackTemplateLine.startsWith("(") && !hackTemplateLine.contains("{"))
                .toList();

        // Validate each template-defined label before collecting it.
        Set<String> collectedTemplateLabels = new LinkedHashSet<>();
        for (String templateLabelDefinition : templateLabelDefinitions) {
            String label = templateLabelDefinition.substring(1, templateLabelDefinition.length() - 1);
            validateTemplateLabel(label, collectedTemplateLabels);
            collectedTemplateLabels.add(label);
        }
        return collectedTemplateLabels;
    }

    /** Rejects reserved and repeated template labels before collecting them. */
    private void validateTemplateLabel(String label, Set<String> collectedTemplateLabels) {
        // Predefined names identify Hack registers and hardware addresses.
        boolean isPredefinedHackSymbol = HackSymbols.predefined().contains(label);

        // Each label definition in a template must have a unique name.
        boolean isDuplicateTemplateLabel = collectedTemplateLabels.contains(label);

        if (isPredefinedHackSymbol || isDuplicateTemplateLabel) {
            throw new IllegalArgumentException("Invalid or duplicate local mapping label: " + label);
        }
    }

    /** Rejects Hack addresses that do not name a supported value or symbol. */
    private void validateHackAddressReferences() {
        List<String> hackAddressLines = hackTemplateLines.stream()
                .filter(hackTemplateLine -> hackTemplateLine.startsWith("@"))
                .toList();

        // Unknown literal names would otherwise become RAM variables in the assembler.
        for (String hackAddressLine : hackAddressLines) {
            String name = hackAddressLine.substring(1);
            if (name.contains("{")
                    || name.matches("[0-9]+")
                    || HackSymbols.predefined().contains(name)
                    || templateDefinedLabels.contains(name)) {
                continue;
            }
            throw new IllegalArgumentException("Undefined literal mapping label: " + name);
        }
    }

    /**
     * Returns VM pattern parameters and their operand values, or null if the pattern does not match.
     * For example, "push constant {value}" and "push constant 7" produce {"{value}": "7"}.
     * A matching pattern without parameters produces an empty map.
     */
    Map<String, String> matchVmOperands(List<String> vmInstructionParts) {
        // A pattern can match only an instruction with the same number of parts.
        if (vmPatternTokens.size() != vmInstructionParts.size()) {
            return null;
        }

        // Map each parameter to its operand value and compare literal command parts by position.
        Map<String, String> vmOperandValuesByParameter = new LinkedHashMap<>();
        for (int operandIndex = 0; operandIndex < vmPatternTokens.size(); operandIndex++) {
            String patternToken = vmPatternTokens.get(operandIndex);
            String vmInstructionPart = vmInstructionParts.get(operandIndex);
            if (isVmParameter(patternToken)) {
                vmOperandValuesByParameter.put(patternToken, vmInstructionPart);
            } else if (!patternToken.equals(vmInstructionPart)) {
                return null;
            }
        }

        // An empty map is a valid match for a pattern without parameters.
        return vmOperandValuesByParameter;
    }

    /** Creates Hack instructions with module-specific static symbols and unique template labels. */
    List<HackInstruction> createHackInstructions(
            String moduleName, Map<String, String> vmOperandValuesByParameter, HackSymbols hackSymbols) {
        // Give template labels unique names for this use of the mapping.
        Map<String, String> renamedLabels = hackSymbols.allocateUniqueTemplateLabels(templateDefinedLabels);

        // Substitute operands and labels before parsing the resulting Hack instructions.
        List<HackInstruction> instructions = new ArrayList<>();
        for (String templateLine : hackTemplateLines) {
            String instructionText =
                    resolveHackTemplateLine(templateLine, moduleName, vmOperandValuesByParameter, renamedLabels);
            HackInstruction instruction = hackInstructionParser.parse(instructionText);
            instructions.add(instruction);
        }
        return List.copyOf(instructions);
    }

    /** Substitutes one template line while keeping VM operands separate from template labels. */
    private String resolveHackTemplateLine(
            String templateLine,
            String moduleName,
            Map<String, String> vmOperandValuesByParameter,
            Map<String, String> renamedLabels) {
        String instructionText = renameTemplateLabel(templateLine, renamedLabels);
        // The class placeholder names the VM module that owns a static variable.
        instructionText = instructionText.replace(CLASS_PARAMETER, moduleName);
        for (Map.Entry<String, String> vmParameterBinding : vmOperandValuesByParameter.entrySet()) {
            instructionText = instructionText.replace(vmParameterBinding.getKey(), vmParameterBinding.getValue());
        }
        return instructionText;
    }

    /** Renames template-defined labels and their references without changing VM operands. */
    private String renameTemplateLabel(String line, Map<String, String> names) {
        if (line.startsWith("@") && names.containsKey(line.substring(1))) {
            return "@" + names.get(line.substring(1));
        }
        if (line.startsWith("(") && names.containsKey(line.substring(1, line.length() - 1))) {
            return "(" + names.get(line.substring(1, line.length() - 1)) + ")";
        }
        return line;
    }

    /**
     * Removes parameter names so duplicate VM variants share a key.
     * For example, "push static {index}" becomes "push static {}".
     */
    String vmPatternKey() {
        return PLACEHOLDER_PATTERN.matcher(String.join(" ", vmPatternTokens)).replaceAll("{}");
    }

    /** Recognizes a whole operand placeholder rather than a fragment of a literal token. */
    private boolean isVmParameter(String token) {
        return PLACEHOLDER_PATTERN.matcher(token).matches();
    }
}
