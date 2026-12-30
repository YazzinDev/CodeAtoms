package dev.yazzin.backend.nand2tetris.domain.compiler.hack;

import dev.yazzin.backend.nand2tetris.domain.exception.compiler.InvalidVmHackMappingException;
import dev.yazzin.backend.nand2tetris.domain.model.hack.VmHackMapping;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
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
        return validatedTemplates(vmHackMappings).size() == REQUIRED_PATTERNS.size();
    }

    /** Requires a template for every VM command variant before translating a complete program. */
    static List<MappingTemplate> completeTemplates(List<VmHackMapping> vmHackMappings) {
        List<MappingTemplate> templates = validatedTemplates(vmHackMappings);
        if (templates.size() != REQUIRED_PATTERNS.size()) {
            throw new InvalidVmHackMappingException(
                    "Expected all " + REQUIRED_PATTERNS.size() + " VM mapping variants");
        }
        return templates;
    }

    /** Keeps one template per supported command variant in submission order. */
    private static List<MappingTemplate> validatedTemplates(List<VmHackMapping> vmHackMappings) {
        Map<String, MappingTemplate> templates = new LinkedHashMap<>();
        for (VmHackMapping mapping : vmHackMappings) {
            MappingTemplate template = validatedTemplate(mapping);
            String patternKey = template.vmPatternKey();
            if (!REQUIRED_PATTERNS.contains(patternKey) || templates.putIfAbsent(patternKey, template) != null) {
                throw new InvalidVmHackMappingException("Unknown or duplicate VM mapping: " + mapping.vm());
            }
        }
        return List.copyOf(templates.values());
    }

    /** Validates one template and identifies its VM variant independently of parameter names. */
    public static String validatedPatternKey(VmHackMapping mapping) {
        return validatedTemplate(mapping).vmPatternKey();
    }

    /** Identifies the submitted pattern when its VM or Hack syntax is invalid. */
    static MappingTemplate validatedTemplate(VmHackMapping mapping) {
        try {
            return new MappingTemplate(mapping);
        } catch (IllegalArgumentException exception) {
            throw new InvalidVmHackMappingException(
                    "Invalid mapping '" + mapping.vm() + "': " + exception.getMessage(), exception);
        }
    }
}
