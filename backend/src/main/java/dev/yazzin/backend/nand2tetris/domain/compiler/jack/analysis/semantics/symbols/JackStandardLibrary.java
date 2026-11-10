package dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.semantics.symbols;

import dev.yazzin.backend.nand2tetris.domain.model.jack.symbol.*;
import java.util.List;

/**
 * Signatures of the eight Nand2Tetris OS classes, without runtime implementations or AST bodies.
 */
final class JackStandardLibrary {
    /** Provides declared library call targets and explicit arities for semantic checking. */
    static List<SubroutineSymbol> subroutines() {
        // Keep the signature table aligned so declarations can be compared row by row.
        // spotless:off
    return List.of(
        new SubroutineSymbol("Math",     "init",           SubroutineKind.FUNCTION,    JackType.VOID,          List.of()),
        new SubroutineSymbol("Math",     "abs",            SubroutineKind.FUNCTION,    JackType.INT,           List.of(JackType.INT)),
        new SubroutineSymbol("Math",     "multiply",       SubroutineKind.FUNCTION,    JackType.INT,           List.of(JackType.INT, JackType.INT)),
        new SubroutineSymbol("Math",     "divide",         SubroutineKind.FUNCTION,    JackType.INT,           List.of(JackType.INT, JackType.INT)),
        new SubroutineSymbol("Math",     "min",            SubroutineKind.FUNCTION,    JackType.INT,           List.of(JackType.INT, JackType.INT)),
        new SubroutineSymbol("Math",     "max",            SubroutineKind.FUNCTION,    JackType.INT,           List.of(JackType.INT, JackType.INT)),
        new SubroutineSymbol("Math",     "sqrt",           SubroutineKind.FUNCTION,    JackType.INT,           List.of(JackType.INT)),

        new SubroutineSymbol("String",   "new",            SubroutineKind.CONSTRUCTOR, new JackType("String"), List.of(JackType.INT)),
        new SubroutineSymbol("String",   "dispose",        SubroutineKind.METHOD,      JackType.VOID,          List.of()),
        new SubroutineSymbol("String",   "length",         SubroutineKind.METHOD,      JackType.INT,           List.of()),
        new SubroutineSymbol("String",   "charAt",         SubroutineKind.METHOD,      JackType.CHAR,          List.of(JackType.INT)),
        new SubroutineSymbol("String",   "setCharAt",      SubroutineKind.METHOD,      JackType.VOID,          List.of(JackType.INT, JackType.CHAR)),
        new SubroutineSymbol("String",   "appendChar",     SubroutineKind.METHOD,      new JackType("String"), List.of(JackType.CHAR)),
        new SubroutineSymbol("String",   "eraseLastChar",  SubroutineKind.METHOD,      JackType.VOID,          List.of()),
        new SubroutineSymbol("String",   "intValue",       SubroutineKind.METHOD,      JackType.INT,           List.of()),
        new SubroutineSymbol("String",   "setInt",         SubroutineKind.METHOD,      JackType.VOID,          List.of(JackType.INT)),
        new SubroutineSymbol("String",   "backSpace",      SubroutineKind.FUNCTION,    JackType.CHAR,          List.of()),
        new SubroutineSymbol("String",   "doubleQuote",    SubroutineKind.FUNCTION,    JackType.CHAR,          List.of()),
        new SubroutineSymbol("String",   "newLine",        SubroutineKind.FUNCTION,    JackType.CHAR,          List.of()),

        new SubroutineSymbol("Array",    "new",            SubroutineKind.FUNCTION,    new JackType("Array"),  List.of(JackType.INT)),
        new SubroutineSymbol("Array",    "dispose",        SubroutineKind.METHOD,      JackType.VOID,          List.of()),

        new SubroutineSymbol("Output",   "init",           SubroutineKind.FUNCTION,    JackType.VOID,          List.of()),
        new SubroutineSymbol("Output",   "moveCursor",     SubroutineKind.FUNCTION,    JackType.VOID,          List.of(JackType.INT, JackType.INT)),
        new SubroutineSymbol("Output",   "printChar",      SubroutineKind.FUNCTION,    JackType.VOID,          List.of(JackType.CHAR)),
        new SubroutineSymbol("Output",   "printString",    SubroutineKind.FUNCTION,    JackType.VOID,          List.of(new JackType("String"))),
        new SubroutineSymbol("Output",   "printInt",       SubroutineKind.FUNCTION,    JackType.VOID,          List.of(JackType.INT)),
        new SubroutineSymbol("Output",   "println",        SubroutineKind.FUNCTION,    JackType.VOID,          List.of()),
        new SubroutineSymbol("Output",   "backSpace",      SubroutineKind.FUNCTION,    JackType.VOID,          List.of()),

        new SubroutineSymbol("Screen",   "init",           SubroutineKind.FUNCTION,    JackType.VOID,          List.of()),
        new SubroutineSymbol("Screen",   "clearScreen",    SubroutineKind.FUNCTION,    JackType.VOID,          List.of()),
        new SubroutineSymbol("Screen",   "setColor",       SubroutineKind.FUNCTION,    JackType.VOID,          List.of(JackType.BOOLEAN)),
        new SubroutineSymbol("Screen",   "drawPixel",      SubroutineKind.FUNCTION,    JackType.VOID,          List.of(JackType.INT, JackType.INT)),
        new SubroutineSymbol("Screen",   "drawLine",       SubroutineKind.FUNCTION,    JackType.VOID,          List.of(JackType.INT, JackType.INT, JackType.INT, JackType.INT)),
        new SubroutineSymbol("Screen",   "drawRectangle",  SubroutineKind.FUNCTION,    JackType.VOID,          List.of(JackType.INT, JackType.INT, JackType.INT, JackType.INT)),
        new SubroutineSymbol("Screen",   "drawCircle",     SubroutineKind.FUNCTION,    JackType.VOID,          List.of(JackType.INT, JackType.INT, JackType.INT)),

        new SubroutineSymbol("Keyboard", "init",           SubroutineKind.FUNCTION,    JackType.VOID,          List.of()),
        new SubroutineSymbol("Keyboard", "keyPressed",     SubroutineKind.FUNCTION,    JackType.CHAR,          List.of()),
        new SubroutineSymbol("Keyboard", "readChar",       SubroutineKind.FUNCTION,    JackType.CHAR,          List.of()),
        new SubroutineSymbol("Keyboard", "readLine",       SubroutineKind.FUNCTION,    new JackType("String"), List.of(new JackType("String"))),
        new SubroutineSymbol("Keyboard", "readInt",        SubroutineKind.FUNCTION,    JackType.INT,           List.of(new JackType("String"))),

        new SubroutineSymbol("Memory",   "init",           SubroutineKind.FUNCTION,    JackType.VOID,          List.of()),
        new SubroutineSymbol("Memory",   "peek",           SubroutineKind.FUNCTION,    JackType.INT,           List.of(JackType.INT)),
        new SubroutineSymbol("Memory",   "poke",           SubroutineKind.FUNCTION,    JackType.VOID,          List.of(JackType.INT, JackType.INT)),
        new SubroutineSymbol("Memory",   "alloc",          SubroutineKind.FUNCTION,    new JackType("Array"),  List.of(JackType.INT)),
        new SubroutineSymbol("Memory",   "deAlloc",        SubroutineKind.FUNCTION,    JackType.VOID,          List.of(new JackType("Array"))),

        new SubroutineSymbol("Sys",      "init",           SubroutineKind.FUNCTION,    JackType.VOID,          List.of()),
        new SubroutineSymbol("Sys",      "halt",           SubroutineKind.FUNCTION,    JackType.VOID,          List.of()),
        new SubroutineSymbol("Sys",      "error",          SubroutineKind.FUNCTION,    JackType.VOID,          List.of(JackType.INT)),
        new SubroutineSymbol("Sys",      "wait",           SubroutineKind.FUNCTION,    JackType.VOID,          List.of(JackType.INT)));
    // spotless:on
    }
}
