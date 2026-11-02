package dev.yazzin.backend.presentation.controller;

/** Supplies complete response examples for the compilation endpoint. */
final class CompilationExamples {
    static final String SUCCESS = """
            {
              "trace": {
                "representations": [
                  {"id":"JACK_0","stage":"JACK","sequenceNumber":0,
                   "content":{"text":"class Main {}","fragmentMappings":[{"fragmentId":"J_0","ranges":[{"startOffset":0,"endOffset":12}]}]},
                   "fragments":[{"id":"J_0","type":"CLASS"}],"sourceFile":"Main.jack"},
                  {"id":"AST_0","stage":"AST","sequenceNumber":1,
                   "content":{"roots":[{"fragmentId":"A_1","label":"Class Main","children":[]}]},
                   "fragments":[{"id":"A_1","type":"CLASS_NODE"}],"sourceFile":"Main.jack"},
                  {"id":"OPTIMIZED_AST_0","stage":"OPTIMIZED_AST","sequenceNumber":2,
                   "content":{"roots":[{"fragmentId":"OA_2","label":"Class Main","children":[]}]},
                   "fragments":[{"id":"OA_2","type":"CLASS_NODE"}],"sourceFile":"Main.jack"},
                  {"id":"OPTIMIZED_JACK_0","stage":"OPTIMIZED_JACK","sequenceNumber":2,
                   "content":{"text":"class Main {\\n}","fragmentMappings":[{"fragmentId":"OJ_3","ranges":[{"startOffset":0,"endOffset":13}]}]},
                   "fragments":[{"id":"OJ_3","type":"CLASS"}],"sourceFile":"Main.jack"},
                  {"id":"VM_0","stage":"VM","sequenceNumber":3,
                   "content":{"text":"","fragmentMappings":[]},"fragments":[],"sourceFile":"Main.jack"},
                  {"id":"HACK","stage":"HACK","sequenceNumber":4,
                   "content":{"text":"","fragmentMappings":[]},"fragments":[]},
                  {"id":"BINARY","stage":"BINARY","sequenceNumber":5,
                   "content":{"text":"","fragmentMappings":[]},"fragments":[]}
                ],
                "relations":[
                  {"id":"R_0","type":"MAPS_TO","sources":["J_0"],"targets":["A_1"]},
                  {"id":"R_1","type":"MAPS_TO","sources":["A_1"],"targets":["OA_2"]},
                  {"id":"R_2","type":"MAPS_TO","sources":["OA_2"],"targets":["OJ_3"]}
                ],
                "optimizationSteps": []
              }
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
