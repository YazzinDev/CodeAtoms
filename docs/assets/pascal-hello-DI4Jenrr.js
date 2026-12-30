/* Dependency licenses: ../licenses/dependencies.md */
var e=`{
  "representations": [
    {
      "id": "PASCAL_SOURCE",
      "displayName": "Pascal",
      "content": {
        "text": "program Hello;\\nbegin\\n  writeln('Hello World');\\nend.\\n",
        "fragmentTextMappings": [
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_0",
            "ranges": [{ "startOffset": 0, "endOffset": 51 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_1",
            "ranges": [{ "startOffset": 0, "endOffset": 6 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_2",
            "ranges": [{ "startOffset": 8, "endOffset": 12 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_3",
            "ranges": [{ "startOffset": 13, "endOffset": 13 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_4",
            "ranges": [{ "startOffset": 15, "endOffset": 50 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_5",
            "ranges": [{ "startOffset": 15, "endOffset": 19 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_6",
            "ranges": [{ "startOffset": 23, "endOffset": 45 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_7",
            "ranges": [{ "startOffset": 23, "endOffset": 45 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_8",
            "ranges": [{ "startOffset": 23, "endOffset": 45 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_9",
            "ranges": [{ "startOffset": 23, "endOffset": 29 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_10",
            "ranges": [{ "startOffset": 30, "endOffset": 30 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_11",
            "ranges": [{ "startOffset": 31, "endOffset": 43 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_12",
            "ranges": [{ "startOffset": 31, "endOffset": 43 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_13",
            "ranges": [{ "startOffset": 31, "endOffset": 43 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_14",
            "ranges": [{ "startOffset": 44, "endOffset": 44 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_15",
            "ranges": [{ "startOffset": 45, "endOffset": 45 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_16",
            "ranges": [{ "startOffset": 47, "endOffset": 49 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_17",
            "ranges": [{ "startOffset": 50, "endOffset": 50 }]
          }
        ],
        "lineNumberMappings": [],
        "syntax": "pascal"
      },
      "fragments": [
        { "id": "PASCAL_SOURCE_FRAGMENT_0", "type": "PASCAL_PROGRAM" },
        { "id": "PASCAL_SOURCE_FRAGMENT_1", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_2", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_3", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_4", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_5", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_6", "type": "PASCAL_STATEMENT_BLOCK" },
        { "id": "PASCAL_SOURCE_FRAGMENT_7", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_8", "type": "PASCAL_WRITELN_STATEMENT" },
        { "id": "PASCAL_SOURCE_FRAGMENT_9", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_10", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_11", "type": "PASCAL_STRING_CONSTANT" },
        { "id": "PASCAL_SOURCE_FRAGMENT_12", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_13", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_14", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_15", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_16", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_17", "type": "PASCAL_SYNTAX" }
      ],
      "sources": ["Hello.pas"]
    },
    {
      "id": "PASCAL_TREE",
      "displayName": "Parse Tree",
      "content": {
        "root": {
          "fragmentId": "PASCAL_TREE_FRAGMENT_0",
          "label": "Program Hello",
          "children": [
            { "fragmentId": "PASCAL_TREE_FRAGMENT_1", "label": "program", "children": [] },
            { "fragmentId": "PASCAL_TREE_FRAGMENT_2", "label": "Hello", "children": [] },
            { "fragmentId": "PASCAL_TREE_FRAGMENT_3", "label": ";", "children": [] },
            {
              "fragmentId": "PASCAL_TREE_FRAGMENT_4",
              "label": "Main",
              "children": [
                { "fragmentId": "PASCAL_TREE_FRAGMENT_5", "label": "begin", "children": [] },
                {
                  "fragmentId": "PASCAL_TREE_FRAGMENT_6",
                  "label": "Statements",
                  "children": [
                    {
                      "fragmentId": "PASCAL_TREE_FRAGMENT_7",
                      "label": "statement",
                      "children": [
                        {
                          "fragmentId": "PASCAL_TREE_FRAGMENT_8",
                          "label": "Writeln",
                          "children": [
                            {
                              "fragmentId": "PASCAL_TREE_FRAGMENT_9",
                              "label": "writeln",
                              "children": []
                            },
                            {
                              "fragmentId": "PASCAL_TREE_FRAGMENT_10",
                              "label": "(",
                              "children": []
                            },
                            {
                              "fragmentId": "PASCAL_TREE_FRAGMENT_11",
                              "label": "String 'Hello World'",
                              "children": [
                                {
                                  "fragmentId": "PASCAL_TREE_FRAGMENT_12",
                                  "label": "literal",
                                  "children": [
                                    {
                                      "fragmentId": "PASCAL_TREE_FRAGMENT_13",
                                      "label": "'Hello World'",
                                      "children": []
                                    }
                                  ]
                                }
                              ]
                            },
                            {
                              "fragmentId": "PASCAL_TREE_FRAGMENT_14",
                              "label": ")",
                              "children": []
                            }
                          ]
                        }
                      ]
                    },
                    { "fragmentId": "PASCAL_TREE_FRAGMENT_15", "label": ";", "children": [] },
                    {
                      "fragmentId": "PASCAL_TREE_FRAGMENT_16",
                      "label": "statement",
                      "children": []
                    }
                  ]
                },
                { "fragmentId": "PASCAL_TREE_FRAGMENT_17", "label": "end", "children": [] },
                { "fragmentId": "PASCAL_TREE_FRAGMENT_18", "label": ".", "children": [] }
              ]
            },
            { "fragmentId": "PASCAL_TREE_FRAGMENT_19", "label": "<EOF>", "children": [] }
          ]
        }
      },
      "fragments": [
        { "id": "PASCAL_TREE_FRAGMENT_0", "type": "PASCAL_PROGRAM" },
        { "id": "PASCAL_TREE_FRAGMENT_1", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_2", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_3", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_4", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_5", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_6", "type": "PASCAL_STATEMENT_BLOCK" },
        { "id": "PASCAL_TREE_FRAGMENT_7", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_8", "type": "PASCAL_WRITELN_STATEMENT" },
        { "id": "PASCAL_TREE_FRAGMENT_9", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_10", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_11", "type": "PASCAL_STRING_CONSTANT" },
        { "id": "PASCAL_TREE_FRAGMENT_12", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_13", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_14", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_15", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_16", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_17", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_18", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_19", "type": "PASCAL_SYNTAX" }
      ],
      "sources": ["Hello.pas"]
    },
    {
      "id": "PASCAL_JASMIN",
      "displayName": "Jasmin",
      "content": {
        "text": ".class public Hello\\n.super java/lang/Object\\n\\n.method public <init>()V\\n    aload_0\\n    invokespecial java/lang/Object/<init>()V\\n    return\\n.end method\\n\\n.method public static main([Ljava/lang/String;)V\\n    .limit stack 100\\n    .limit locals 100\\n\\n    getstatic java/lang/System/out Ljava/io/PrintStream;\\n    ldc \\"Hello World\\"\\n    invokevirtual java/io/PrintStream/println(Ljava/lang/String;)V\\n\\n    return\\n.end method",
        "fragmentTextMappings": [
          {
            "fragmentId": "PASCAL_JASMIN_FRAGMENT",
            "ranges": [{ "startOffset": 0, "endOffset": 412 }]
          },
          {
            "fragmentId": "PASCAL_JASMIN_TEMPLATE_0",
            "ranges": [{ "startOffset": 301, "endOffset": 321 }]
          },
          {
            "fragmentId": "PASCAL_JASMIN_TEMPLATE_1",
            "ranges": [{ "startOffset": 244, "endOffset": 388 }]
          },
          {
            "fragmentId": "PASCAL_JASMIN_TEMPLATE_2",
            "ranges": [{ "startOffset": 244, "endOffset": 388 }]
          },
          {
            "fragmentId": "PASCAL_JASMIN_TEMPLATE_3",
            "ranges": [{ "startOffset": 0, "endOffset": 412 }]
          }
        ],
        "lineNumberMappings": [],
        "syntax": "jasmin"
      },
      "fragments": [
        { "id": "PASCAL_JASMIN_FRAGMENT", "type": "JASMIN_DOCUMENT" },
        { "id": "PASCAL_JASMIN_TEMPLATE_0", "type": "JASMIN_CONSTANT" },
        { "id": "PASCAL_JASMIN_TEMPLATE_1", "type": "JASMIN_WRITELN_BLOCK" },
        { "id": "PASCAL_JASMIN_TEMPLATE_2", "type": "JASMIN_STATEMENT_BLOCK" },
        { "id": "PASCAL_JASMIN_TEMPLATE_3", "type": "JASMIN_PROGRAM" }
      ],
      "sources": ["Hello.pas"]
    }
  ],
  "relations": [
    {
      "id": "PASCAL_RELATION_0",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_0"],
      "targets": ["PASCAL_TREE_FRAGMENT_0"]
    },
    {
      "id": "PASCAL_RELATION_1",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_0"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_1"]
    },
    {
      "id": "PASCAL_RELATION_2",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_0"],
      "targets": ["PASCAL_TREE_FRAGMENT_1"]
    },
    {
      "id": "PASCAL_RELATION_3",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_1"],
      "targets": ["PASCAL_TREE_FRAGMENT_1"]
    },
    {
      "id": "PASCAL_RELATION_4",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_0"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_2"]
    },
    {
      "id": "PASCAL_RELATION_5",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_0"],
      "targets": ["PASCAL_TREE_FRAGMENT_2"]
    },
    {
      "id": "PASCAL_RELATION_6",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_2"],
      "targets": ["PASCAL_TREE_FRAGMENT_2"]
    },
    {
      "id": "PASCAL_RELATION_7",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_0"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_3"]
    },
    {
      "id": "PASCAL_RELATION_8",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_0"],
      "targets": ["PASCAL_TREE_FRAGMENT_3"]
    },
    {
      "id": "PASCAL_RELATION_9",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_3"],
      "targets": ["PASCAL_TREE_FRAGMENT_3"]
    },
    {
      "id": "PASCAL_RELATION_10",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_0"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_4"]
    },
    {
      "id": "PASCAL_RELATION_11",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_0"],
      "targets": ["PASCAL_TREE_FRAGMENT_4"]
    },
    {
      "id": "PASCAL_RELATION_12",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_4"],
      "targets": ["PASCAL_TREE_FRAGMENT_4"]
    },
    {
      "id": "PASCAL_RELATION_13",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_4"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_5"]
    },
    {
      "id": "PASCAL_RELATION_14",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_4"],
      "targets": ["PASCAL_TREE_FRAGMENT_5"]
    },
    {
      "id": "PASCAL_RELATION_15",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_5"],
      "targets": ["PASCAL_TREE_FRAGMENT_5"]
    },
    {
      "id": "PASCAL_RELATION_16",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_4"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_6"]
    },
    {
      "id": "PASCAL_RELATION_17",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_4"],
      "targets": ["PASCAL_TREE_FRAGMENT_6"]
    },
    {
      "id": "PASCAL_RELATION_18",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_6"],
      "targets": ["PASCAL_TREE_FRAGMENT_6"]
    },
    {
      "id": "PASCAL_RELATION_19",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_6"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_7"]
    },
    {
      "id": "PASCAL_RELATION_20",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_6"],
      "targets": ["PASCAL_TREE_FRAGMENT_7"]
    },
    {
      "id": "PASCAL_RELATION_21",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_7"],
      "targets": ["PASCAL_TREE_FRAGMENT_7"]
    },
    {
      "id": "PASCAL_RELATION_22",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_7"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_8"]
    },
    {
      "id": "PASCAL_RELATION_23",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_7"],
      "targets": ["PASCAL_TREE_FRAGMENT_8"]
    },
    {
      "id": "PASCAL_RELATION_24",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_8"],
      "targets": ["PASCAL_TREE_FRAGMENT_8"]
    },
    {
      "id": "PASCAL_RELATION_25",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_8"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_9"]
    },
    {
      "id": "PASCAL_RELATION_26",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_8"],
      "targets": ["PASCAL_TREE_FRAGMENT_9"]
    },
    {
      "id": "PASCAL_RELATION_27",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_9"],
      "targets": ["PASCAL_TREE_FRAGMENT_9"]
    },
    {
      "id": "PASCAL_RELATION_28",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_8"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_10"]
    },
    {
      "id": "PASCAL_RELATION_29",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_8"],
      "targets": ["PASCAL_TREE_FRAGMENT_10"]
    },
    {
      "id": "PASCAL_RELATION_30",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_10"],
      "targets": ["PASCAL_TREE_FRAGMENT_10"]
    },
    {
      "id": "PASCAL_RELATION_31",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_8"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_11"]
    },
    {
      "id": "PASCAL_RELATION_32",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_8"],
      "targets": ["PASCAL_TREE_FRAGMENT_11"]
    },
    {
      "id": "PASCAL_RELATION_33",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_11"],
      "targets": ["PASCAL_TREE_FRAGMENT_11"]
    },
    {
      "id": "PASCAL_RELATION_34",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_11"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_12"]
    },
    {
      "id": "PASCAL_RELATION_35",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_11"],
      "targets": ["PASCAL_TREE_FRAGMENT_12"]
    },
    {
      "id": "PASCAL_RELATION_36",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_12"],
      "targets": ["PASCAL_TREE_FRAGMENT_12"]
    },
    {
      "id": "PASCAL_RELATION_37",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_12"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_13"]
    },
    {
      "id": "PASCAL_RELATION_38",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_12"],
      "targets": ["PASCAL_TREE_FRAGMENT_13"]
    },
    {
      "id": "PASCAL_RELATION_39",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_13"],
      "targets": ["PASCAL_TREE_FRAGMENT_13"]
    },
    {
      "id": "PASCAL_RELATION_40",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_8"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_14"]
    },
    {
      "id": "PASCAL_RELATION_41",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_8"],
      "targets": ["PASCAL_TREE_FRAGMENT_14"]
    },
    {
      "id": "PASCAL_RELATION_42",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_14"],
      "targets": ["PASCAL_TREE_FRAGMENT_14"]
    },
    {
      "id": "PASCAL_RELATION_43",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_6"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_15"]
    },
    {
      "id": "PASCAL_RELATION_44",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_6"],
      "targets": ["PASCAL_TREE_FRAGMENT_15"]
    },
    {
      "id": "PASCAL_RELATION_45",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_15"],
      "targets": ["PASCAL_TREE_FRAGMENT_15"]
    },
    {
      "id": "PASCAL_RELATION_46",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_6"],
      "targets": ["PASCAL_TREE_FRAGMENT_16"]
    },
    {
      "id": "PASCAL_RELATION_47",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_4"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_16"]
    },
    {
      "id": "PASCAL_RELATION_48",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_4"],
      "targets": ["PASCAL_TREE_FRAGMENT_17"]
    },
    {
      "id": "PASCAL_RELATION_49",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_16"],
      "targets": ["PASCAL_TREE_FRAGMENT_17"]
    },
    {
      "id": "PASCAL_RELATION_50",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_4"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_17"]
    },
    {
      "id": "PASCAL_RELATION_51",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_4"],
      "targets": ["PASCAL_TREE_FRAGMENT_18"]
    },
    {
      "id": "PASCAL_RELATION_52",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_17"],
      "targets": ["PASCAL_TREE_FRAGMENT_18"]
    },
    {
      "id": "PASCAL_RELATION_53",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_0"],
      "targets": ["PASCAL_TREE_FRAGMENT_19"]
    },
    {
      "id": "PASCAL_RELATION_54",
      "type": "CONTAINS",
      "sources": ["PASCAL_JASMIN_TEMPLATE_1"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_0"]
    },
    {
      "id": "PASCAL_RELATION_55",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_11"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_0"]
    },
    {
      "id": "PASCAL_RELATION_56",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_12"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_0"]
    },
    {
      "id": "PASCAL_RELATION_57",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_13"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_0"]
    },
    {
      "id": "PASCAL_RELATION_58",
      "type": "CONTAINS",
      "sources": ["PASCAL_JASMIN_TEMPLATE_2"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_1"]
    },
    {
      "id": "PASCAL_RELATION_59",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_7"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_1"]
    },
    {
      "id": "PASCAL_RELATION_60",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_8"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_1"]
    },
    {
      "id": "PASCAL_RELATION_61",
      "type": "CONTAINS",
      "sources": ["PASCAL_JASMIN_TEMPLATE_3"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_2"]
    },
    {
      "id": "PASCAL_RELATION_62",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_4"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_2"]
    },
    {
      "id": "PASCAL_RELATION_63",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_6"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_2"]
    },
    {
      "id": "PASCAL_RELATION_64",
      "type": "CONTAINS",
      "sources": ["PASCAL_JASMIN_FRAGMENT"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_3"]
    },
    {
      "id": "PASCAL_RELATION_65",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_0"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_3"]
    },
    {
      "id": "PASCAL_RELATION_66",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_2"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_3"]
    }
  ],
  "optimizationSteps": []
}
`;export{e as default};