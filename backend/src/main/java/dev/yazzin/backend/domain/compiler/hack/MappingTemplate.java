package dev.yazzin.backend.domain.compiler.hack;

import dev.yazzin.backend.domain.model.compiler.hack.*;
import java.util.*;
import java.util.regex.Pattern;

/** Validates one template and keeps literal labels separate from operand placeholders. */
final class MappingTemplate {
    private static final Pattern PARAMETER = Pattern.compile("\\{([A-Za-z][A-Za-z0-9]*)\\}");
    private final List<String> header;
    private final List<String> lines;
    private final Set<String> localLabels = new LinkedHashSet<>();
    private final HackInstructionParser parser = new HackInstructionParser();

    /** Rejects unknown parameters and invalid assembly before any VM instruction is translated. */
    MappingTemplate(VmHackMapping mapping) {
        header = List.of(mapping.vm().strip().split("\\s+"));
        checkHeader();
        lines = mapping.hack().stream()
                .map(line -> line.split("//", 2)[0].replaceAll("\\s+", ""))
                .filter(line -> !line.isEmpty())
                .toList();
        if (lines.isEmpty()) throw new IllegalArgumentException("Empty Hack mapping: " + mapping.vm());
        Set<String> parameters = new HashSet<>();
        for (String token : header) {
            if (isParameter(token) && !parameters.add(token))
                throw new IllegalArgumentException("Repeated VM parameter: " + token);
        }
        for (String line : lines) validateLine(line, parameters);
        for (String line : lines) validateReference(line);
    }

    /**
     * Allows all VM variants while keeping operand placeholders in their actual operand positions.
     */
    private void checkHeader() {
        String command = header.getFirst();
        boolean valid = switch (command) {
            case "push", "pop" -> validMemoryPattern();
            case "label", "goto", "if-goto" -> header.size() == 2 && isParameter(header.get(1));
            case "function", "call" -> header.size() == 3 && isParameter(header.get(1)) && isParameter(header.get(2));
            default ->
                header.size() == 1
                        && Set.of("add", "sub", "neg", "and", "or", "not", "eq", "lt", "gt", "return")
                                .contains(command);
        };
        if (!valid) throw new IllegalArgumentException("Invalid VM mapping pattern: " + String.join(" ", header));
    }

    /** Splits pointer 0 and 1 into fixed variants. Other segments bind their numeric operand. */
    private boolean validMemoryPattern() {
        if (header.size() != 3) return false;
        String segment = header.get(1);
        if (!Set.of("constant", "local", "argument", "this", "that", "temp", "pointer", "static")
                .contains(segment)) return false;
        if (header.getFirst().equals("pop") && segment.equals("constant")) return false;
        return segment.equals("pointer") ? Set.of("0", "1").contains(header.get(2)) : isParameter(header.get(2));
    }

    /** Checks syntax with symbolic stand-ins but records labels from the original template. */
    private void validateLine(String line, Set<String> parameters) {
        PARAMETER.matcher(line).results().forEach(match -> {
            if (!parameters.contains(match.group()))
                throw new IllegalArgumentException("Undeclared mapping parameter: " + match.group());
        });
        String sample = PARAMETER.matcher(line).replaceAll("PARAMETER");
        parser.parse(sample);
        if (line.startsWith("(") && !line.contains("{")) {
            String label = line.substring(1, line.length() - 1);
            if (HackSymbols.predefined().contains(label) || label.startsWith("STATIC.") || !localLabels.add(label)) {
                throw new IllegalArgumentException("Invalid or duplicate local mapping label: " + label);
            }
        }
    }

    /** Prevents a misspelled jump label from silently becoming a RAM variable in the assembler. */
    private void validateReference(String line) {
        if (!line.startsWith("@")) return;
        String name = line.substring(1);
        if (name.startsWith("STATIC.")) {
            if (header.size() != 3 || !header.get(1).equals("static") || !name.equals("STATIC." + header.get(2))) {
                throw new IllegalArgumentException("STATIC must use the static index parameter");
            }
            return;
        }
        if (name.contains("{")
                || name.matches("[0-9]+")
                || HackSymbols.predefined().contains(name)
                || localLabels.contains(name)) return;
        throw new IllegalArgumentException("Undefined literal mapping label: " + name);
    }

    /** Matches typed operands by position. Literal pointer indices select their own templates. */
    Map<String, String> bind(List<String> operands) {
        if (header.size() != operands.size()) return null;
        Map<String, String> values = new LinkedHashMap<>();
        for (int i = 0; i < header.size(); i++) {
            String token = header.get(i);
            if (isParameter(token)) values.put(token, operands.get(i));
            else if (!token.equals(operands.get(i))) return null;
        }
        return values;
    }

    /** Renames literal symbols before replacing parameters so equal operand names stay untouched. */
    HackBlock expand(String moduleName, Map<String, String> values, HackSymbols symbols) {
        Map<String, String> renamed = symbols.allocate(localLabels);
        List<HackInstruction> instructions = new ArrayList<>();
        for (String original : lines) {
            String line = renameLiteral(original, renamed);
            for (Map.Entry<String, String> value : values.entrySet())
                line = line.replace(value.getKey(), value.getValue());
            // Only the literal template marker denotes module storage. A call operand can start with
            // STATIC.
            if (original.startsWith("@STATIC.")) line = "@" + moduleName + "." + line.substring("@STATIC.".length());
            HackInstruction instruction = parser.parse(line);
            instructions.add(instruction);
        }
        HackBlock block = new HackBlock(instructions);
        return block;
    }

    /** Only literal definitions and matching literal A operands belong to this expansion. */
    private String renameLiteral(String line, Map<String, String> names) {
        if (line.startsWith("@") && names.containsKey(line.substring(1))) return "@" + names.get(line.substring(1));
        if (line.startsWith("(") && names.containsKey(line.substring(1, line.length() - 1)))
            return "(" + names.get(line.substring(1, line.length() - 1)) + ")";
        return line;
    }

    /** Normalizes parameter names so an override can rename operands without adding a new variant. */
    String key() {
        return PARAMETER.matcher(String.join(" ", header)).replaceAll("{}");
    }

    /** Recognizes a whole operand placeholder rather than a fragment of a literal token. */
    private boolean isParameter(String token) {
        return PARAMETER.matcher(token).matches();
    }
}
