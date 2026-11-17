package dev.yazzin.backend.nand2tetris.domain.compiler.hack;

import dev.yazzin.backend.nand2tetris.domain.exception.compiler.InvalidVmHackMappingException;
import dev.yazzin.backend.nand2tetris.domain.model.hack.VmHackMapping;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/** Identifies the VM command patterns needed to translate a complete program to Hack. */
public final class VmHackMappingCatalog {
    private static final Set<String> REQUIRED_PATTERNS = Set.of(
            "push constant {}",
            "push local {}",
            "push argument {}",
            "push this {}",
            "push that {}",
            "push temp {}",
            "push pointer 0",
            "push pointer 1",
            "push static {}",
            "pop local {}",
            "pop argument {}",
            "pop this {}",
            "pop that {}",
            "pop temp {}",
            "pop pointer 0",
            "pop pointer 1",
            "pop static {}",
            "add",
            "sub",
            "and",
            "or",
            "neg",
            "not",
            "eq",
            "lt",
            "gt",
            "label {}",
            "goto {}",
            "if-goto {}",
            "function {} {}",
            "call {} {}",
            "return");

    private VmHackMappingCatalog() {}

    /** Validates submitted templates and returns whether every VM command variant is present. */
    public static boolean isComplete(List<VmHackMapping> vmHackMappings) {
        Set<String> submittedPatterns = new HashSet<>();
        for (VmHackMapping mapping : vmHackMappings) {
            String patternKey = validatedPatternKey(mapping);
            if (!REQUIRED_PATTERNS.contains(patternKey) || submittedPatterns.contains(patternKey)) {
                throw new InvalidVmHackMappingException("Unknown or duplicate VM mapping: " + mapping.vm());
            }
            submittedPatterns.add(patternKey);
        }
        boolean complete = submittedPatterns.equals(REQUIRED_PATTERNS);
        return complete;
    }

    /** Validates one template and identifies its VM variant independently of parameter names. */
    public static String validatedPatternKey(VmHackMapping mapping) {
        try {
            MappingTemplate mappingTemplate = new MappingTemplate(mapping);
            String patternKey = mappingTemplate.vmPatternKey();
            return patternKey;
        } catch (IllegalArgumentException exception) {
            throw new InvalidVmHackMappingException(
                    "Invalid mapping '" + mapping.vm() + "': " + exception.getMessage(), exception);
        }
    }
}
