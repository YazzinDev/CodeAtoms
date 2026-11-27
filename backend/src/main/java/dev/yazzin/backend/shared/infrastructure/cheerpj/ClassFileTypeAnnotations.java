package dev.yazzin.backend.shared.infrastructure.cheerpj;

import java.io.DataInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.lang.reflect.Constructor;
import java.lang.reflect.Executable;
import java.lang.reflect.Method;
import java.util.HashMap;
import java.util.Map;

/**
 * Reads class-file type annotations for the compiler worker's request validation.
 *
 * <p>This Codex-generated reader supports the CheerpJ hooks for OpenJDK's native
 * {@code Field.getTypeAnnotationBytes0} and {@code Executable.getTypeAnnotationBytes0} methods.
 * The hooks supply the original class-file bytes so Hibernate Validator can apply the Jakarta
 * Validation annotations used by Spring.
 *
 * @see <a href="https://docs.oracle.com/javase/specs/jvms/se21/html/jvms-4.html#jvms-4.1">JVMS §4.1 (class-file layout and magic number)</a>
 * @see <a href="https://docs.oracle.com/javase/specs/jvms/se21/html/jvms-4.html#jvms-4.3">JVMS §4.3 (field and method descriptors)</a>
 * @see <a href="https://docs.oracle.com/javase/specs/jvms/se21/html/jvms-4.html#jvms-4.4">JVMS §4.4 (constant-pool tags and entry layouts)</a>
 * @see <a href="https://docs.oracle.com/javase/specs/jvms/se21/html/jvms-4.html#jvms-4.5">JVMS §4.5 (field table entries)</a>
 * @see <a href="https://docs.oracle.com/javase/specs/jvms/se21/html/jvms-4.html#jvms-4.6">JVMS §4.6 (method table entries)</a>
 * @see <a href="https://docs.oracle.com/javase/specs/jvms/se21/html/jvms-4.html#jvms-4.7">JVMS §4.7 (attribute names and lengths)</a>
 * @see <a href="https://docs.oracle.com/javase/specs/jvms/se21/html/jvms-4.html#jvms-4.7.20">JVMS §4.7.20 (runtime-visible type annotations)</a>
 */
public final class ClassFileTypeAnnotations {
    private static final ClassValue<Attributes> ATTRIBUTES = new ClassValue<>() {
        @Override
        protected Attributes computeValue(Class<?> declaringClass) {
            return readAttributes(declaringClass);
        }
    };

    private record Member(String name, String descriptor) {}

    private record Attributes(Map<Member, byte[]> fields, Map<Member, byte[]> executables) {}

    private ClassFileTypeAnnotations() {}

    /** Returns the field's runtime-visible type annotations, or null when it has none. */
    public static byte[] forField(String declaringClassName, String fieldName) throws ReflectiveOperationException {
        Class<?> declaringClass = loadDeclaringClass(declaringClassName);
        String descriptor = declaringClass.getDeclaredField(fieldName).getType().descriptorString();
        return ATTRIBUTES.get(declaringClass).fields().get(new Member(fieldName, descriptor));
    }

    /** Returns the runtime-visible type annotations on a method or constructor and its parameters. */
    public static byte[] forExecutable(String declaringClassName, String signature)
            throws ReflectiveOperationException {
        Class<?> declaringClass = loadDeclaringClass(declaringClassName);
        Map<Member, byte[]> executableAttributes =
                ATTRIBUTES.get(declaringClass).executables();
        if (executableAttributes.isEmpty()) {
            return null;
        }
        for (Method method : declaringClass.getDeclaredMethods()) {
            if (method.toString().equals(signature)) {
                return executableAttributes.get(memberOf(method));
            }
        }
        for (Constructor<?> constructor : declaringClass.getDeclaredConstructors()) {
            if (constructor.toString().equals(signature)) {
                return executableAttributes.get(memberOf(constructor));
            }
        }
        throw new NoSuchMethodException(signature);
    }

    /** Looks up the declaring class in the classpath loaded by the worker. */
    private static Class<?> loadDeclaringClass(String className) throws ClassNotFoundException {
        return Class.forName(className, false, ClassFileTypeAnnotations.class.getClassLoader());
    }

    /** Uses the full JVM descriptor to distinguish overloaded members in a class file. */
    private static Member memberOf(Executable executable) {
        StringBuilder descriptor = new StringBuilder("(");
        for (Class<?> parameterType : executable.getParameterTypes()) {
            descriptor.append(parameterType.descriptorString());
        }
        descriptor.append(')');

        if (executable instanceof Method method) {
            descriptor.append(method.getReturnType().descriptorString());
            return new Member(method.getName(), descriptor.toString());
        }
        return new Member("<init>", descriptor.append('V').toString());
    }

    /** Locates the field and method tables in the original bytes of the declaring class. */
    private static Attributes readAttributes(Class<?> declaringClass) {
        String resourceName = "/" + declaringClass.getName().replace('.', '/') + ".class";
        try (InputStream resource = declaringClass.getResourceAsStream(resourceName)) {
            if (resource == null) {
                throw new IOException("Class bytes unavailable for " + declaringClass.getName());
            }
            DataInputStream classFile = new DataInputStream(resource);
            if (classFile.readInt() != 0xcafebabe) {
                throw new IOException("Invalid class file " + resourceName);
            }
            classFile.skipNBytes(4); // Minor and major versions.
            String[] utf8Constants = readUtf8Constants(classFile);
            classFile.skipNBytes(6); // Access flags, this class and superclass.
            classFile.skipNBytes(2L * classFile.readUnsignedShort()); // Implemented interfaces.
            return new Attributes(readMembers(classFile, utf8Constants), readMembers(classFile, utf8Constants));
        } catch (IOException exception) {
            throw new UncheckedIOException(exception);
        }
    }

    /** Keeps the UTF-8 entries at their original constant-pool indexes. */
    private static String[] readUtf8Constants(DataInputStream classFile) throws IOException {
        String[] utf8Constants = new String[classFile.readUnsignedShort()];
        for (int index = 1; index < utf8Constants.length; index++) {
            switch (classFile.readUnsignedByte()) {
                case 1 -> utf8Constants[index] = classFile.readUTF();
                case 3, 4, 9, 10, 11, 12, 17, 18 -> classFile.skipNBytes(4);
                case 5, 6 -> {
                    classFile.skipNBytes(8);
                    index++; // Long and double constants occupy two indexes.
                }
                case 7, 8, 16, 19, 20 -> classFile.skipNBytes(2);
                case 15 -> classFile.skipNBytes(3);
                default -> throw new IOException("Unknown constant-pool entry");
            }
        }
        return utf8Constants;
    }

    /** Reads type-annotation attributes from one member table. */
    private static Map<Member, byte[]> readMembers(DataInputStream classFile, String[] utf8Constants)
            throws IOException {
        Map<Member, byte[]> members = new HashMap<>();
        int memberCount = classFile.readUnsignedShort();
        for (int index = 0; index < memberCount; index++) {
            classFile.skipNBytes(2); // Member access flags.
            Member member = new Member(
                    utf8Constants[classFile.readUnsignedShort()], utf8Constants[classFile.readUnsignedShort()]);
            byte[] annotations = readTypeAnnotations(classFile, utf8Constants);
            if (annotations != null) {
                members.put(member, annotations);
            }
        }
        return members;
    }

    /** Copies the raw attribute so the JVM can resolve its constant-pool references. */
    private static byte[] readTypeAnnotations(DataInputStream classFile, String[] utf8Constants) throws IOException {
        byte[] annotations = null;
        int attributeCount = classFile.readUnsignedShort();
        for (int index = 0; index < attributeCount; index++) {
            String attributeName = utf8Constants[classFile.readUnsignedShort()];
            int attributeLength = classFile.readInt();
            if ("RuntimeVisibleTypeAnnotations".equals(attributeName)) {
                annotations = new byte[attributeLength];
                classFile.readFully(annotations);
            } else {
                classFile.skipNBytes(Integer.toUnsignedLong(attributeLength));
            }
        }
        return annotations;
    }
}
