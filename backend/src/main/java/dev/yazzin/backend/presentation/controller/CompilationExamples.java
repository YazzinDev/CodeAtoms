package dev.yazzin.backend.presentation.controller;

/** Supplies complete response examples for the compilation endpoint. */
final class CompilationExamples {
    static final String SUCCESS = """
            {
              "trace": {
                "representations": [
                  {"id":"JACK_0","stage":"JACK","displayName":"Jack","sequenceNumber":0,
                   "content":{"text":"class Main {}","syntax":"jack","lineNumberMappings":[],"fragmentTextMappings":[{"fragmentId":"J_0","ranges":[{"startOffset":0,"endOffset":12}]}]},
                   "fragments":[{"id":"J_0","type":"CLASS"}],"sources":["Main.jack"]},
                  {"id":"AST_0","stage":"AST","displayName":"AST","sequenceNumber":1,
                   "content":{"roots":[{"fragmentId":"A_1","label":"Class Main","children":[]}]},
                   "fragments":[{"id":"A_1","type":"CLASS_NODE"}],"sources":["Main.jack"]},
                  {"id":"VM_0","stage":"VM","displayName":"VM","sequenceNumber":2,
                   "content":{"text":"","syntax":"vm","lineNumberMappings":[],"fragmentTextMappings":[]},"fragments":[],"sources":["Main.jack"]},
                  {"id":"HACK","stage":"HACK","displayName":"Hack","sequenceNumber":3,
                   "content":{"text":"","syntax":"hack","lineNumberMappings":[],"fragmentTextMappings":[]},"fragments":[],"sources":["Main.jack"]},
                  {"id":"BINARY","stage":"BINARY","displayName":"Binary","sequenceNumber":4,
                   "content":{"text":"","lineNumberMappings":[],"fragmentTextMappings":[]},"fragments":[],"sources":["Main.jack"]}
                ],
                "relations":[
                  {"id":"R_0","type":"MAPS_TO","sources":["J_0"],"targets":["A_1"]}
                ],
                "optimizationSteps": []
              },
              "warnings": []
            }
            """;
    static final String SYNTAX_ERROR = """
            {"diagnostics":[{"code":"SYNTAX_ERROR","phase":"PARSING",
            "message":"mismatched input '<EOF>' expecting {'constructor', 'function', 'method', 'field', 'static', '}'}",
            "sourceFileName":"Main.jack","line":1,"column":13}]}
            """;
    static final String SEMANTIC_ERROR = """
            {"diagnostics":[{"code":"UNKNOWN_VARIABLE","phase":"SEMANTIC_ANALYSIS",
            "message":"Unknown variable 'x'.","sourceFileName":"Main.jack",
            "range":{"startOffset":40,"endOffset":40},"line":1,"column":41}]}
            """;
    static final String INTERNAL_ERROR = """
            {"diagnostics":[{"code":"INTERNAL_ERROR","message":"Compilation failed unexpectedly."}]}
            """;

    private CompilationExamples() {}
}
