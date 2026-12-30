/* Dependency licenses: ../licenses/dependencies.md */
var e=`{
  "representations": [
    {
      "id": "PASCAL_SOURCE",
      "displayName": "Pascal",
      "content": {
        "text": "program SumLoop;\\nvar n, total: integer;\\nbegin\\n  n := 3;\\n  total := 0;\\n  while n > 0 do\\n  begin\\n    total := total + n;\\n    n := n - 1;\\n  end;\\n  writeln(total);\\nend.\\n",
        "fragmentTextMappings": [
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_0",
            "ranges": [{ "startOffset": 0, "endOffset": 164 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_1",
            "ranges": [{ "startOffset": 0, "endOffset": 6 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_2",
            "ranges": [{ "startOffset": 8, "endOffset": 14 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_3",
            "ranges": [{ "startOffset": 15, "endOffset": 15 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_4",
            "ranges": [{ "startOffset": 17, "endOffset": 38 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_5",
            "ranges": [{ "startOffset": 17, "endOffset": 19 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_6",
            "ranges": [{ "startOffset": 21, "endOffset": 38 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_7",
            "ranges": [{ "startOffset": 21, "endOffset": 21 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_8",
            "ranges": [{ "startOffset": 22, "endOffset": 22 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_9",
            "ranges": [{ "startOffset": 24, "endOffset": 28 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_10",
            "ranges": [{ "startOffset": 29, "endOffset": 29 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_11",
            "ranges": [{ "startOffset": 31, "endOffset": 37 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_12",
            "ranges": [{ "startOffset": 31, "endOffset": 37 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_13",
            "ranges": [{ "startOffset": 38, "endOffset": 38 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_14",
            "ranges": [{ "startOffset": 40, "endOffset": 163 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_15",
            "ranges": [{ "startOffset": 40, "endOffset": 44 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_16",
            "ranges": [{ "startOffset": 48, "endOffset": 158 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_17",
            "ranges": [{ "startOffset": 48, "endOffset": 54 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_18",
            "ranges": [{ "startOffset": 48, "endOffset": 54 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_19",
            "ranges": [{ "startOffset": 48, "endOffset": 48 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_20",
            "ranges": [{ "startOffset": 50, "endOffset": 51 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_21",
            "ranges": [{ "startOffset": 53, "endOffset": 53 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_22",
            "ranges": [{ "startOffset": 53, "endOffset": 53 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_23",
            "ranges": [{ "startOffset": 53, "endOffset": 53 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_24",
            "ranges": [{ "startOffset": 54, "endOffset": 54 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_25",
            "ranges": [{ "startOffset": 58, "endOffset": 68 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_26",
            "ranges": [{ "startOffset": 58, "endOffset": 68 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_27",
            "ranges": [{ "startOffset": 58, "endOffset": 62 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_28",
            "ranges": [{ "startOffset": 64, "endOffset": 65 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_29",
            "ranges": [{ "startOffset": 67, "endOffset": 67 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_30",
            "ranges": [{ "startOffset": 67, "endOffset": 67 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_31",
            "ranges": [{ "startOffset": 67, "endOffset": 67 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_32",
            "ranges": [{ "startOffset": 68, "endOffset": 68 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_33",
            "ranges": [{ "startOffset": 72, "endOffset": 140 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_34",
            "ranges": [{ "startOffset": 72, "endOffset": 140 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_35",
            "ranges": [{ "startOffset": 72, "endOffset": 76 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_36",
            "ranges": [{ "startOffset": 78, "endOffset": 82 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_37",
            "ranges": [{ "startOffset": 78, "endOffset": 78 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_38",
            "ranges": [{ "startOffset": 78, "endOffset": 78 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_39",
            "ranges": [{ "startOffset": 80, "endOffset": 80 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_40",
            "ranges": [{ "startOffset": 80, "endOffset": 80 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_41",
            "ranges": [{ "startOffset": 82, "endOffset": 82 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_42",
            "ranges": [{ "startOffset": 82, "endOffset": 82 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_43",
            "ranges": [{ "startOffset": 82, "endOffset": 82 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_44",
            "ranges": [{ "startOffset": 84, "endOffset": 85 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_45",
            "ranges": [{ "startOffset": 89, "endOffset": 139 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_46",
            "ranges": [{ "startOffset": 89, "endOffset": 139 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_47",
            "ranges": [{ "startOffset": 89, "endOffset": 93 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_48",
            "ranges": [{ "startOffset": 99, "endOffset": 133 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_49",
            "ranges": [{ "startOffset": 99, "endOffset": 117 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_50",
            "ranges": [{ "startOffset": 99, "endOffset": 117 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_51",
            "ranges": [{ "startOffset": 99, "endOffset": 103 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_52",
            "ranges": [{ "startOffset": 105, "endOffset": 106 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_53",
            "ranges": [{ "startOffset": 108, "endOffset": 116 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_54",
            "ranges": [{ "startOffset": 108, "endOffset": 112 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_55",
            "ranges": [{ "startOffset": 108, "endOffset": 112 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_56",
            "ranges": [{ "startOffset": 114, "endOffset": 114 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_57",
            "ranges": [{ "startOffset": 116, "endOffset": 116 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_58",
            "ranges": [{ "startOffset": 116, "endOffset": 116 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_59",
            "ranges": [{ "startOffset": 117, "endOffset": 117 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_60",
            "ranges": [{ "startOffset": 123, "endOffset": 133 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_61",
            "ranges": [{ "startOffset": 123, "endOffset": 133 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_62",
            "ranges": [{ "startOffset": 123, "endOffset": 123 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_63",
            "ranges": [{ "startOffset": 125, "endOffset": 126 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_64",
            "ranges": [{ "startOffset": 128, "endOffset": 132 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_65",
            "ranges": [{ "startOffset": 128, "endOffset": 128 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_66",
            "ranges": [{ "startOffset": 128, "endOffset": 128 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_67",
            "ranges": [{ "startOffset": 130, "endOffset": 130 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_68",
            "ranges": [{ "startOffset": 132, "endOffset": 132 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_69",
            "ranges": [{ "startOffset": 132, "endOffset": 132 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_70",
            "ranges": [{ "startOffset": 132, "endOffset": 132 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_71",
            "ranges": [{ "startOffset": 133, "endOffset": 133 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_72",
            "ranges": [{ "startOffset": 137, "endOffset": 139 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_73",
            "ranges": [{ "startOffset": 140, "endOffset": 140 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_74",
            "ranges": [{ "startOffset": 144, "endOffset": 158 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_75",
            "ranges": [{ "startOffset": 144, "endOffset": 158 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_76",
            "ranges": [{ "startOffset": 144, "endOffset": 150 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_77",
            "ranges": [{ "startOffset": 151, "endOffset": 151 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_78",
            "ranges": [{ "startOffset": 152, "endOffset": 156 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_79",
            "ranges": [{ "startOffset": 152, "endOffset": 156 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_80",
            "ranges": [{ "startOffset": 157, "endOffset": 157 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_81",
            "ranges": [{ "startOffset": 158, "endOffset": 158 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_82",
            "ranges": [{ "startOffset": 160, "endOffset": 162 }]
          },
          {
            "fragmentId": "PASCAL_SOURCE_FRAGMENT_83",
            "ranges": [{ "startOffset": 163, "endOffset": 163 }]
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
        { "id": "PASCAL_SOURCE_FRAGMENT_6", "type": "PASCAL_VARIABLE_DECLARATION" },
        { "id": "PASCAL_SOURCE_FRAGMENT_7", "type": "PASCAL_GLOBAL_VARIABLE" },
        { "id": "PASCAL_SOURCE_FRAGMENT_8", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_9", "type": "PASCAL_GLOBAL_VARIABLE" },
        { "id": "PASCAL_SOURCE_FRAGMENT_10", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_11", "type": "PASCAL_TYPE" },
        { "id": "PASCAL_SOURCE_FRAGMENT_12", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_13", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_14", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_15", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_16", "type": "PASCAL_STATEMENT_BLOCK" },
        { "id": "PASCAL_SOURCE_FRAGMENT_17", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_18", "type": "PASCAL_ASSIGNMENT" },
        { "id": "PASCAL_SOURCE_FRAGMENT_19", "type": "PASCAL_ASSIGNMENT_TARGET" },
        { "id": "PASCAL_SOURCE_FRAGMENT_20", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_21", "type": "PASCAL_INTEGER_CONSTANT" },
        { "id": "PASCAL_SOURCE_FRAGMENT_22", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_23", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_24", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_25", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_26", "type": "PASCAL_ASSIGNMENT" },
        { "id": "PASCAL_SOURCE_FRAGMENT_27", "type": "PASCAL_ASSIGNMENT_TARGET" },
        { "id": "PASCAL_SOURCE_FRAGMENT_28", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_29", "type": "PASCAL_INTEGER_CONSTANT" },
        { "id": "PASCAL_SOURCE_FRAGMENT_30", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_31", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_32", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_33", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_34", "type": "PASCAL_WHILE_STATEMENT" },
        { "id": "PASCAL_SOURCE_FRAGMENT_35", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_36", "type": "PASCAL_BINARY_EXPRESSION" },
        { "id": "PASCAL_SOURCE_FRAGMENT_37", "type": "PASCAL_VARIABLE_REFERENCE" },
        { "id": "PASCAL_SOURCE_FRAGMENT_38", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_39", "type": "PASCAL_OPERATOR" },
        { "id": "PASCAL_SOURCE_FRAGMENT_40", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_41", "type": "PASCAL_INTEGER_CONSTANT" },
        { "id": "PASCAL_SOURCE_FRAGMENT_42", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_43", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_44", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_45", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_46", "type": "PASCAL_STATEMENT_BLOCK" },
        { "id": "PASCAL_SOURCE_FRAGMENT_47", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_48", "type": "PASCAL_STATEMENT_BLOCK" },
        { "id": "PASCAL_SOURCE_FRAGMENT_49", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_50", "type": "PASCAL_ASSIGNMENT" },
        { "id": "PASCAL_SOURCE_FRAGMENT_51", "type": "PASCAL_ASSIGNMENT_TARGET" },
        { "id": "PASCAL_SOURCE_FRAGMENT_52", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_53", "type": "PASCAL_BINARY_EXPRESSION" },
        { "id": "PASCAL_SOURCE_FRAGMENT_54", "type": "PASCAL_VARIABLE_REFERENCE" },
        { "id": "PASCAL_SOURCE_FRAGMENT_55", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_56", "type": "PASCAL_OPERATOR" },
        { "id": "PASCAL_SOURCE_FRAGMENT_57", "type": "PASCAL_VARIABLE_REFERENCE" },
        { "id": "PASCAL_SOURCE_FRAGMENT_58", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_59", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_60", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_61", "type": "PASCAL_ASSIGNMENT" },
        { "id": "PASCAL_SOURCE_FRAGMENT_62", "type": "PASCAL_ASSIGNMENT_TARGET" },
        { "id": "PASCAL_SOURCE_FRAGMENT_63", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_64", "type": "PASCAL_BINARY_EXPRESSION" },
        { "id": "PASCAL_SOURCE_FRAGMENT_65", "type": "PASCAL_VARIABLE_REFERENCE" },
        { "id": "PASCAL_SOURCE_FRAGMENT_66", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_67", "type": "PASCAL_OPERATOR" },
        { "id": "PASCAL_SOURCE_FRAGMENT_68", "type": "PASCAL_INTEGER_CONSTANT" },
        { "id": "PASCAL_SOURCE_FRAGMENT_69", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_70", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_71", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_72", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_73", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_74", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_75", "type": "PASCAL_WRITELN_STATEMENT" },
        { "id": "PASCAL_SOURCE_FRAGMENT_76", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_77", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_78", "type": "PASCAL_VARIABLE_REFERENCE" },
        { "id": "PASCAL_SOURCE_FRAGMENT_79", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_80", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_81", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_82", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_SOURCE_FRAGMENT_83", "type": "PASCAL_SYNTAX" }
      ],
      "sources": ["SumLoop.pas"]
    },
    {
      "id": "PASCAL_TREE",
      "displayName": "Parse Tree",
      "content": {
        "root": {
          "fragmentId": "PASCAL_TREE_FRAGMENT_0",
          "label": "Program SumLoop",
          "children": [
            { "fragmentId": "PASCAL_TREE_FRAGMENT_1", "label": "program", "children": [] },
            { "fragmentId": "PASCAL_TREE_FRAGMENT_2", "label": "SumLoop", "children": [] },
            { "fragmentId": "PASCAL_TREE_FRAGMENT_3", "label": ";", "children": [] },
            {
              "fragmentId": "PASCAL_TREE_FRAGMENT_4",
              "label": "Variables",
              "children": [
                { "fragmentId": "PASCAL_TREE_FRAGMENT_5", "label": "var", "children": [] },
                {
                  "fragmentId": "PASCAL_TREE_FRAGMENT_6",
                  "label": "Variable declaration",
                  "children": [
                    { "fragmentId": "PASCAL_TREE_FRAGMENT_7", "label": "Static n", "children": [] },
                    { "fragmentId": "PASCAL_TREE_FRAGMENT_8", "label": ",", "children": [] },
                    {
                      "fragmentId": "PASCAL_TREE_FRAGMENT_9",
                      "label": "Static total",
                      "children": []
                    },
                    { "fragmentId": "PASCAL_TREE_FRAGMENT_10", "label": ":", "children": [] },
                    {
                      "fragmentId": "PASCAL_TREE_FRAGMENT_11",
                      "label": "Type integer",
                      "children": [
                        {
                          "fragmentId": "PASCAL_TREE_FRAGMENT_12",
                          "label": "integer",
                          "children": []
                        }
                      ]
                    },
                    { "fragmentId": "PASCAL_TREE_FRAGMENT_13", "label": ";", "children": [] }
                  ]
                }
              ]
            },
            {
              "fragmentId": "PASCAL_TREE_FRAGMENT_14",
              "label": "Main",
              "children": [
                { "fragmentId": "PASCAL_TREE_FRAGMENT_15", "label": "begin", "children": [] },
                {
                  "fragmentId": "PASCAL_TREE_FRAGMENT_16",
                  "label": "Statements",
                  "children": [
                    {
                      "fragmentId": "PASCAL_TREE_FRAGMENT_17",
                      "label": "statement",
                      "children": [
                        {
                          "fragmentId": "PASCAL_TREE_FRAGMENT_18",
                          "label": "Assignment",
                          "children": [
                            {
                              "fragmentId": "PASCAL_TREE_FRAGMENT_19",
                              "label": "Target n",
                              "children": []
                            },
                            {
                              "fragmentId": "PASCAL_TREE_FRAGMENT_20",
                              "label": ":=",
                              "children": []
                            },
                            {
                              "fragmentId": "PASCAL_TREE_FRAGMENT_21",
                              "label": "Integer 3",
                              "children": [
                                {
                                  "fragmentId": "PASCAL_TREE_FRAGMENT_22",
                                  "label": "literal",
                                  "children": [
                                    {
                                      "fragmentId": "PASCAL_TREE_FRAGMENT_23",
                                      "label": "3",
                                      "children": []
                                    }
                                  ]
                                }
                              ]
                            }
                          ]
                        }
                      ]
                    },
                    { "fragmentId": "PASCAL_TREE_FRAGMENT_24", "label": ";", "children": [] },
                    {
                      "fragmentId": "PASCAL_TREE_FRAGMENT_25",
                      "label": "statement",
                      "children": [
                        {
                          "fragmentId": "PASCAL_TREE_FRAGMENT_26",
                          "label": "Assignment",
                          "children": [
                            {
                              "fragmentId": "PASCAL_TREE_FRAGMENT_27",
                              "label": "Target total",
                              "children": []
                            },
                            {
                              "fragmentId": "PASCAL_TREE_FRAGMENT_28",
                              "label": ":=",
                              "children": []
                            },
                            {
                              "fragmentId": "PASCAL_TREE_FRAGMENT_29",
                              "label": "Integer 0",
                              "children": [
                                {
                                  "fragmentId": "PASCAL_TREE_FRAGMENT_30",
                                  "label": "literal",
                                  "children": [
                                    {
                                      "fragmentId": "PASCAL_TREE_FRAGMENT_31",
                                      "label": "0",
                                      "children": []
                                    }
                                  ]
                                }
                              ]
                            }
                          ]
                        }
                      ]
                    },
                    { "fragmentId": "PASCAL_TREE_FRAGMENT_32", "label": ";", "children": [] },
                    {
                      "fragmentId": "PASCAL_TREE_FRAGMENT_33",
                      "label": "statement",
                      "children": [
                        {
                          "fragmentId": "PASCAL_TREE_FRAGMENT_34",
                          "label": "While",
                          "children": [
                            {
                              "fragmentId": "PASCAL_TREE_FRAGMENT_35",
                              "label": "while",
                              "children": []
                            },
                            {
                              "fragmentId": "PASCAL_TREE_FRAGMENT_36",
                              "label": "Comparison",
                              "children": [
                                {
                                  "fragmentId": "PASCAL_TREE_FRAGMENT_37",
                                  "label": "Variable n",
                                  "children": [
                                    {
                                      "fragmentId": "PASCAL_TREE_FRAGMENT_38",
                                      "label": "n",
                                      "children": []
                                    }
                                  ]
                                },
                                {
                                  "fragmentId": "PASCAL_TREE_FRAGMENT_39",
                                  "label": "Operator >",
                                  "children": [
                                    {
                                      "fragmentId": "PASCAL_TREE_FRAGMENT_40",
                                      "label": ">",
                                      "children": []
                                    }
                                  ]
                                },
                                {
                                  "fragmentId": "PASCAL_TREE_FRAGMENT_41",
                                  "label": "Integer 0",
                                  "children": [
                                    {
                                      "fragmentId": "PASCAL_TREE_FRAGMENT_42",
                                      "label": "literal",
                                      "children": [
                                        {
                                          "fragmentId": "PASCAL_TREE_FRAGMENT_43",
                                          "label": "0",
                                          "children": []
                                        }
                                      ]
                                    }
                                  ]
                                }
                              ]
                            },
                            {
                              "fragmentId": "PASCAL_TREE_FRAGMENT_44",
                              "label": "do",
                              "children": []
                            },
                            {
                              "fragmentId": "PASCAL_TREE_FRAGMENT_45",
                              "label": "statement",
                              "children": [
                                {
                                  "fragmentId": "PASCAL_TREE_FRAGMENT_46",
                                  "label": "Block",
                                  "children": [
                                    {
                                      "fragmentId": "PASCAL_TREE_FRAGMENT_47",
                                      "label": "begin",
                                      "children": []
                                    },
                                    {
                                      "fragmentId": "PASCAL_TREE_FRAGMENT_48",
                                      "label": "Statements",
                                      "children": [
                                        {
                                          "fragmentId": "PASCAL_TREE_FRAGMENT_49",
                                          "label": "statement",
                                          "children": [
                                            {
                                              "fragmentId": "PASCAL_TREE_FRAGMENT_50",
                                              "label": "Assignment",
                                              "children": [
                                                {
                                                  "fragmentId": "PASCAL_TREE_FRAGMENT_51",
                                                  "label": "Target total",
                                                  "children": []
                                                },
                                                {
                                                  "fragmentId": "PASCAL_TREE_FRAGMENT_52",
                                                  "label": ":=",
                                                  "children": []
                                                },
                                                {
                                                  "fragmentId": "PASCAL_TREE_FRAGMENT_53",
                                                  "label": "Binary expression",
                                                  "children": [
                                                    {
                                                      "fragmentId": "PASCAL_TREE_FRAGMENT_54",
                                                      "label": "Variable total",
                                                      "children": [
                                                        {
                                                          "fragmentId": "PASCAL_TREE_FRAGMENT_55",
                                                          "label": "total",
                                                          "children": []
                                                        }
                                                      ]
                                                    },
                                                    {
                                                      "fragmentId": "PASCAL_TREE_FRAGMENT_56",
                                                      "label": "Operator +",
                                                      "children": []
                                                    },
                                                    {
                                                      "fragmentId": "PASCAL_TREE_FRAGMENT_57",
                                                      "label": "Variable n",
                                                      "children": [
                                                        {
                                                          "fragmentId": "PASCAL_TREE_FRAGMENT_58",
                                                          "label": "n",
                                                          "children": []
                                                        }
                                                      ]
                                                    }
                                                  ]
                                                }
                                              ]
                                            }
                                          ]
                                        },
                                        {
                                          "fragmentId": "PASCAL_TREE_FRAGMENT_59",
                                          "label": ";",
                                          "children": []
                                        },
                                        {
                                          "fragmentId": "PASCAL_TREE_FRAGMENT_60",
                                          "label": "statement",
                                          "children": [
                                            {
                                              "fragmentId": "PASCAL_TREE_FRAGMENT_61",
                                              "label": "Assignment",
                                              "children": [
                                                {
                                                  "fragmentId": "PASCAL_TREE_FRAGMENT_62",
                                                  "label": "Target n",
                                                  "children": []
                                                },
                                                {
                                                  "fragmentId": "PASCAL_TREE_FRAGMENT_63",
                                                  "label": ":=",
                                                  "children": []
                                                },
                                                {
                                                  "fragmentId": "PASCAL_TREE_FRAGMENT_64",
                                                  "label": "Binary expression",
                                                  "children": [
                                                    {
                                                      "fragmentId": "PASCAL_TREE_FRAGMENT_65",
                                                      "label": "Variable n",
                                                      "children": [
                                                        {
                                                          "fragmentId": "PASCAL_TREE_FRAGMENT_66",
                                                          "label": "n",
                                                          "children": []
                                                        }
                                                      ]
                                                    },
                                                    {
                                                      "fragmentId": "PASCAL_TREE_FRAGMENT_67",
                                                      "label": "Operator -",
                                                      "children": []
                                                    },
                                                    {
                                                      "fragmentId": "PASCAL_TREE_FRAGMENT_68",
                                                      "label": "Integer 1",
                                                      "children": [
                                                        {
                                                          "fragmentId": "PASCAL_TREE_FRAGMENT_69",
                                                          "label": "literal",
                                                          "children": [
                                                            {
                                                              "fragmentId": "PASCAL_TREE_FRAGMENT_70",
                                                              "label": "1",
                                                              "children": []
                                                            }
                                                          ]
                                                        }
                                                      ]
                                                    }
                                                  ]
                                                }
                                              ]
                                            }
                                          ]
                                        },
                                        {
                                          "fragmentId": "PASCAL_TREE_FRAGMENT_71",
                                          "label": ";",
                                          "children": []
                                        },
                                        {
                                          "fragmentId": "PASCAL_TREE_FRAGMENT_72",
                                          "label": "statement",
                                          "children": []
                                        }
                                      ]
                                    },
                                    {
                                      "fragmentId": "PASCAL_TREE_FRAGMENT_73",
                                      "label": "end",
                                      "children": []
                                    }
                                  ]
                                }
                              ]
                            }
                          ]
                        }
                      ]
                    },
                    { "fragmentId": "PASCAL_TREE_FRAGMENT_74", "label": ";", "children": [] },
                    {
                      "fragmentId": "PASCAL_TREE_FRAGMENT_75",
                      "label": "statement",
                      "children": [
                        {
                          "fragmentId": "PASCAL_TREE_FRAGMENT_76",
                          "label": "Writeln",
                          "children": [
                            {
                              "fragmentId": "PASCAL_TREE_FRAGMENT_77",
                              "label": "writeln",
                              "children": []
                            },
                            {
                              "fragmentId": "PASCAL_TREE_FRAGMENT_78",
                              "label": "(",
                              "children": []
                            },
                            {
                              "fragmentId": "PASCAL_TREE_FRAGMENT_79",
                              "label": "Variable total",
                              "children": [
                                {
                                  "fragmentId": "PASCAL_TREE_FRAGMENT_80",
                                  "label": "total",
                                  "children": []
                                }
                              ]
                            },
                            {
                              "fragmentId": "PASCAL_TREE_FRAGMENT_81",
                              "label": ")",
                              "children": []
                            }
                          ]
                        }
                      ]
                    },
                    { "fragmentId": "PASCAL_TREE_FRAGMENT_82", "label": ";", "children": [] },
                    {
                      "fragmentId": "PASCAL_TREE_FRAGMENT_83",
                      "label": "statement",
                      "children": []
                    }
                  ]
                },
                { "fragmentId": "PASCAL_TREE_FRAGMENT_84", "label": "end", "children": [] },
                { "fragmentId": "PASCAL_TREE_FRAGMENT_85", "label": ".", "children": [] }
              ]
            },
            { "fragmentId": "PASCAL_TREE_FRAGMENT_86", "label": "<EOF>", "children": [] }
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
        { "id": "PASCAL_TREE_FRAGMENT_6", "type": "PASCAL_VARIABLE_DECLARATION" },
        { "id": "PASCAL_TREE_FRAGMENT_7", "type": "PASCAL_GLOBAL_VARIABLE" },
        { "id": "PASCAL_TREE_FRAGMENT_8", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_9", "type": "PASCAL_GLOBAL_VARIABLE" },
        { "id": "PASCAL_TREE_FRAGMENT_10", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_11", "type": "PASCAL_TYPE" },
        { "id": "PASCAL_TREE_FRAGMENT_12", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_13", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_14", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_15", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_16", "type": "PASCAL_STATEMENT_BLOCK" },
        { "id": "PASCAL_TREE_FRAGMENT_17", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_18", "type": "PASCAL_ASSIGNMENT" },
        { "id": "PASCAL_TREE_FRAGMENT_19", "type": "PASCAL_ASSIGNMENT_TARGET" },
        { "id": "PASCAL_TREE_FRAGMENT_20", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_21", "type": "PASCAL_INTEGER_CONSTANT" },
        { "id": "PASCAL_TREE_FRAGMENT_22", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_23", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_24", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_25", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_26", "type": "PASCAL_ASSIGNMENT" },
        { "id": "PASCAL_TREE_FRAGMENT_27", "type": "PASCAL_ASSIGNMENT_TARGET" },
        { "id": "PASCAL_TREE_FRAGMENT_28", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_29", "type": "PASCAL_INTEGER_CONSTANT" },
        { "id": "PASCAL_TREE_FRAGMENT_30", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_31", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_32", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_33", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_34", "type": "PASCAL_WHILE_STATEMENT" },
        { "id": "PASCAL_TREE_FRAGMENT_35", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_36", "type": "PASCAL_BINARY_EXPRESSION" },
        { "id": "PASCAL_TREE_FRAGMENT_37", "type": "PASCAL_VARIABLE_REFERENCE" },
        { "id": "PASCAL_TREE_FRAGMENT_38", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_39", "type": "PASCAL_OPERATOR" },
        { "id": "PASCAL_TREE_FRAGMENT_40", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_41", "type": "PASCAL_INTEGER_CONSTANT" },
        { "id": "PASCAL_TREE_FRAGMENT_42", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_43", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_44", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_45", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_46", "type": "PASCAL_STATEMENT_BLOCK" },
        { "id": "PASCAL_TREE_FRAGMENT_47", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_48", "type": "PASCAL_STATEMENT_BLOCK" },
        { "id": "PASCAL_TREE_FRAGMENT_49", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_50", "type": "PASCAL_ASSIGNMENT" },
        { "id": "PASCAL_TREE_FRAGMENT_51", "type": "PASCAL_ASSIGNMENT_TARGET" },
        { "id": "PASCAL_TREE_FRAGMENT_52", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_53", "type": "PASCAL_BINARY_EXPRESSION" },
        { "id": "PASCAL_TREE_FRAGMENT_54", "type": "PASCAL_VARIABLE_REFERENCE" },
        { "id": "PASCAL_TREE_FRAGMENT_55", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_56", "type": "PASCAL_OPERATOR" },
        { "id": "PASCAL_TREE_FRAGMENT_57", "type": "PASCAL_VARIABLE_REFERENCE" },
        { "id": "PASCAL_TREE_FRAGMENT_58", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_59", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_60", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_61", "type": "PASCAL_ASSIGNMENT" },
        { "id": "PASCAL_TREE_FRAGMENT_62", "type": "PASCAL_ASSIGNMENT_TARGET" },
        { "id": "PASCAL_TREE_FRAGMENT_63", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_64", "type": "PASCAL_BINARY_EXPRESSION" },
        { "id": "PASCAL_TREE_FRAGMENT_65", "type": "PASCAL_VARIABLE_REFERENCE" },
        { "id": "PASCAL_TREE_FRAGMENT_66", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_67", "type": "PASCAL_OPERATOR" },
        { "id": "PASCAL_TREE_FRAGMENT_68", "type": "PASCAL_INTEGER_CONSTANT" },
        { "id": "PASCAL_TREE_FRAGMENT_69", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_70", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_71", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_72", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_73", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_74", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_75", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_76", "type": "PASCAL_WRITELN_STATEMENT" },
        { "id": "PASCAL_TREE_FRAGMENT_77", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_78", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_79", "type": "PASCAL_VARIABLE_REFERENCE" },
        { "id": "PASCAL_TREE_FRAGMENT_80", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_81", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_82", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_83", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_84", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_85", "type": "PASCAL_SYNTAX" },
        { "id": "PASCAL_TREE_FRAGMENT_86", "type": "PASCAL_SYNTAX" }
      ],
      "sources": ["SumLoop.pas"]
    },
    {
      "id": "PASCAL_JASMIN",
      "displayName": "Jasmin",
      "content": {
        "text": ".class public SumLoop\\n.super java/lang/Object\\n\\n.field public static n I\\n.field public static total I\\n\\n.method public <init>()V\\n    aload_0\\n    invokespecial java/lang/Object/<init>()V\\n    return\\n.end method\\n\\n.method public static main([Ljava/lang/String;)V\\n    .limit stack 100\\n    .limit locals 100\\n\\n    ldc 3\\n    putstatic SumLoop/n I\\n    ldc 0\\n    putstatic SumLoop/total I\\n    L2:\\n    getstatic SumLoop/n I\\n    ldc 0\\n    if_icmpgt L0\\n    iconst_0\\n    goto L1\\n    L0:\\n    iconst_1\\n    L1:\\n    ifeq L3\\n    getstatic SumLoop/total I\\n    getstatic SumLoop/n I\\n    iadd\\n    putstatic SumLoop/total I\\n    getstatic SumLoop/n I\\n    ldc 1\\n    isub\\n    putstatic SumLoop/n I\\n    goto L2\\n    L3:\\n    getstatic java/lang/System/out Ljava/io/PrintStream;\\n    getstatic SumLoop/total I\\n    invokevirtual java/io/PrintStream/println(I)V\\n\\n    return\\n.end method",
        "fragmentTextMappings": [
          {
            "fragmentId": "PASCAL_JASMIN_FRAGMENT",
            "ranges": [{ "startOffset": 0, "endOffset": 849 }]
          },
          {
            "fragmentId": "PASCAL_JASMIN_TEMPLATE_0",
            "ranges": [{ "startOffset": 47, "endOffset": 70 }]
          },
          {
            "fragmentId": "PASCAL_JASMIN_TEMPLATE_1",
            "ranges": [{ "startOffset": 72, "endOffset": 99 }]
          },
          {
            "fragmentId": "PASCAL_JASMIN_TEMPLATE_2",
            "ranges": [{ "startOffset": 301, "endOffset": 309 }]
          },
          {
            "fragmentId": "PASCAL_JASMIN_TEMPLATE_3",
            "ranges": [{ "startOffset": 311, "endOffset": 335 }]
          },
          {
            "fragmentId": "PASCAL_JASMIN_TEMPLATE_4",
            "ranges": [{ "startOffset": 301, "endOffset": 335 }]
          },
          {
            "fragmentId": "PASCAL_JASMIN_TEMPLATE_5",
            "ranges": [{ "startOffset": 337, "endOffset": 345 }]
          },
          {
            "fragmentId": "PASCAL_JASMIN_TEMPLATE_6",
            "ranges": [{ "startOffset": 347, "endOffset": 375 }]
          },
          {
            "fragmentId": "PASCAL_JASMIN_TEMPLATE_7",
            "ranges": [{ "startOffset": 337, "endOffset": 375 }]
          },
          {
            "fragmentId": "PASCAL_JASMIN_TEMPLATE_8",
            "ranges": [{ "startOffset": 385, "endOffset": 409 }]
          },
          {
            "fragmentId": "PASCAL_JASMIN_TEMPLATE_9",
            "ranges": [{ "startOffset": 411, "endOffset": 419 }]
          },
          {
            "fragmentId": "PASCAL_JASMIN_TEMPLATE_10",
            "ranges": [{ "startOffset": 385, "endOffset": 490 }]
          },
          {
            "fragmentId": "PASCAL_JASMIN_TEMPLATE_11",
            "ranges": [{ "startOffset": 504, "endOffset": 532 }]
          },
          {
            "fragmentId": "PASCAL_JASMIN_TEMPLATE_12",
            "ranges": [{ "startOffset": 534, "endOffset": 558 }]
          },
          {
            "fragmentId": "PASCAL_JASMIN_TEMPLATE_13",
            "ranges": [{ "startOffset": 504, "endOffset": 567 }]
          },
          {
            "fragmentId": "PASCAL_JASMIN_TEMPLATE_14",
            "ranges": [{ "startOffset": 569, "endOffset": 597 }]
          },
          {
            "fragmentId": "PASCAL_JASMIN_TEMPLATE_15",
            "ranges": [{ "startOffset": 504, "endOffset": 597 }]
          },
          {
            "fragmentId": "PASCAL_JASMIN_TEMPLATE_16",
            "ranges": [{ "startOffset": 599, "endOffset": 623 }]
          },
          {
            "fragmentId": "PASCAL_JASMIN_TEMPLATE_17",
            "ranges": [{ "startOffset": 625, "endOffset": 633 }]
          },
          {
            "fragmentId": "PASCAL_JASMIN_TEMPLATE_18",
            "ranges": [{ "startOffset": 599, "endOffset": 642 }]
          },
          {
            "fragmentId": "PASCAL_JASMIN_TEMPLATE_19",
            "ranges": [{ "startOffset": 644, "endOffset": 668 }]
          },
          {
            "fragmentId": "PASCAL_JASMIN_TEMPLATE_20",
            "ranges": [{ "startOffset": 599, "endOffset": 668 }]
          },
          {
            "fragmentId": "PASCAL_JASMIN_TEMPLATE_21",
            "ranges": [{ "startOffset": 504, "endOffset": 668 }]
          },
          {
            "fragmentId": "PASCAL_JASMIN_TEMPLATE_22",
            "ranges": [{ "startOffset": 377, "endOffset": 688 }]
          },
          {
            "fragmentId": "PASCAL_JASMIN_TEMPLATE_23",
            "ranges": [{ "startOffset": 747, "endOffset": 775 }]
          },
          {
            "fragmentId": "PASCAL_JASMIN_TEMPLATE_24",
            "ranges": [{ "startOffset": 690, "endOffset": 825 }]
          },
          {
            "fragmentId": "PASCAL_JASMIN_TEMPLATE_25",
            "ranges": [{ "startOffset": 301, "endOffset": 825 }]
          },
          {
            "fragmentId": "PASCAL_JASMIN_TEMPLATE_26",
            "ranges": [{ "startOffset": 0, "endOffset": 849 }]
          },
          {
            "fragmentId": "PASCAL_JASMIN_TEMPLATE_27",
            "ranges": [{ "startOffset": 425, "endOffset": 436 }]
          },
          {
            "fragmentId": "PASCAL_JASMIN_TEMPLATE_28",
            "ranges": [{ "startOffset": 564, "endOffset": 567 }]
          },
          {
            "fragmentId": "PASCAL_JASMIN_TEMPLATE_29",
            "ranges": [{ "startOffset": 639, "endOffset": 642 }]
          }
        ],
        "lineNumberMappings": [],
        "syntax": "jasmin"
      },
      "fragments": [
        { "id": "PASCAL_JASMIN_FRAGMENT", "type": "JASMIN_DOCUMENT" },
        { "id": "PASCAL_JASMIN_TEMPLATE_0", "type": "JASMIN_FIELD" },
        { "id": "PASCAL_JASMIN_TEMPLATE_1", "type": "JASMIN_FIELD" },
        { "id": "PASCAL_JASMIN_TEMPLATE_2", "type": "JASMIN_CONSTANT" },
        { "id": "PASCAL_JASMIN_TEMPLATE_3", "type": "JASMIN_STORE_GLOBAL" },
        { "id": "PASCAL_JASMIN_TEMPLATE_4", "type": "JASMIN_ASSIGNMENT_BLOCK" },
        { "id": "PASCAL_JASMIN_TEMPLATE_5", "type": "JASMIN_CONSTANT" },
        { "id": "PASCAL_JASMIN_TEMPLATE_6", "type": "JASMIN_STORE_GLOBAL" },
        { "id": "PASCAL_JASMIN_TEMPLATE_7", "type": "JASMIN_ASSIGNMENT_BLOCK" },
        { "id": "PASCAL_JASMIN_TEMPLATE_8", "type": "JASMIN_LOAD_GLOBAL" },
        { "id": "PASCAL_JASMIN_TEMPLATE_9", "type": "JASMIN_CONSTANT" },
        { "id": "PASCAL_JASMIN_TEMPLATE_10", "type": "JASMIN_COMPARISON" },
        { "id": "PASCAL_JASMIN_TEMPLATE_11", "type": "JASMIN_LOAD_GLOBAL" },
        { "id": "PASCAL_JASMIN_TEMPLATE_12", "type": "JASMIN_LOAD_GLOBAL" },
        { "id": "PASCAL_JASMIN_TEMPLATE_13", "type": "JASMIN_BINARY_EXPRESSION" },
        { "id": "PASCAL_JASMIN_TEMPLATE_14", "type": "JASMIN_STORE_GLOBAL" },
        { "id": "PASCAL_JASMIN_TEMPLATE_15", "type": "JASMIN_ASSIGNMENT_BLOCK" },
        { "id": "PASCAL_JASMIN_TEMPLATE_16", "type": "JASMIN_LOAD_GLOBAL" },
        { "id": "PASCAL_JASMIN_TEMPLATE_17", "type": "JASMIN_CONSTANT" },
        { "id": "PASCAL_JASMIN_TEMPLATE_18", "type": "JASMIN_BINARY_EXPRESSION" },
        { "id": "PASCAL_JASMIN_TEMPLATE_19", "type": "JASMIN_STORE_GLOBAL" },
        { "id": "PASCAL_JASMIN_TEMPLATE_20", "type": "JASMIN_ASSIGNMENT_BLOCK" },
        { "id": "PASCAL_JASMIN_TEMPLATE_21", "type": "JASMIN_STATEMENT_BLOCK" },
        { "id": "PASCAL_JASMIN_TEMPLATE_22", "type": "JASMIN_WHILE_BLOCK" },
        { "id": "PASCAL_JASMIN_TEMPLATE_23", "type": "JASMIN_LOAD_GLOBAL" },
        { "id": "PASCAL_JASMIN_TEMPLATE_24", "type": "JASMIN_WRITELN_BLOCK" },
        { "id": "PASCAL_JASMIN_TEMPLATE_25", "type": "JASMIN_STATEMENT_BLOCK" },
        { "id": "PASCAL_JASMIN_TEMPLATE_26", "type": "JASMIN_PROGRAM" },
        { "id": "PASCAL_JASMIN_TEMPLATE_27", "type": "JASMIN_INSTRUCTION" },
        { "id": "PASCAL_JASMIN_TEMPLATE_28", "type": "JASMIN_INSTRUCTION" },
        { "id": "PASCAL_JASMIN_TEMPLATE_29", "type": "JASMIN_INSTRUCTION" }
      ],
      "sources": ["SumLoop.pas"]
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
      "sources": ["PASCAL_SOURCE_FRAGMENT_6"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_8"]
    },
    {
      "id": "PASCAL_RELATION_23",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_6"],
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
      "sources": ["PASCAL_SOURCE_FRAGMENT_6"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_9"]
    },
    {
      "id": "PASCAL_RELATION_26",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_6"],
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
      "sources": ["PASCAL_SOURCE_FRAGMENT_6"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_10"]
    },
    {
      "id": "PASCAL_RELATION_29",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_6"],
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
      "sources": ["PASCAL_SOURCE_FRAGMENT_6"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_11"]
    },
    {
      "id": "PASCAL_RELATION_32",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_6"],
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
      "sources": ["PASCAL_SOURCE_FRAGMENT_6"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_13"]
    },
    {
      "id": "PASCAL_RELATION_38",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_6"],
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
      "sources": ["PASCAL_SOURCE_FRAGMENT_0"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_14"]
    },
    {
      "id": "PASCAL_RELATION_41",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_0"],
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
      "sources": ["PASCAL_SOURCE_FRAGMENT_14"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_15"]
    },
    {
      "id": "PASCAL_RELATION_44",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_14"],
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
      "sources": ["PASCAL_SOURCE_FRAGMENT_14"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_16"]
    },
    {
      "id": "PASCAL_RELATION_47",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_14"],
      "targets": ["PASCAL_TREE_FRAGMENT_16"]
    },
    {
      "id": "PASCAL_RELATION_48",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_16"],
      "targets": ["PASCAL_TREE_FRAGMENT_16"]
    },
    {
      "id": "PASCAL_RELATION_49",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_16"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_17"]
    },
    {
      "id": "PASCAL_RELATION_50",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_16"],
      "targets": ["PASCAL_TREE_FRAGMENT_17"]
    },
    {
      "id": "PASCAL_RELATION_51",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_17"],
      "targets": ["PASCAL_TREE_FRAGMENT_17"]
    },
    {
      "id": "PASCAL_RELATION_52",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_17"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_18"]
    },
    {
      "id": "PASCAL_RELATION_53",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_17"],
      "targets": ["PASCAL_TREE_FRAGMENT_18"]
    },
    {
      "id": "PASCAL_RELATION_54",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_18"],
      "targets": ["PASCAL_TREE_FRAGMENT_18"]
    },
    {
      "id": "PASCAL_RELATION_55",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_18"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_19"]
    },
    {
      "id": "PASCAL_RELATION_56",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_18"],
      "targets": ["PASCAL_TREE_FRAGMENT_19"]
    },
    {
      "id": "PASCAL_RELATION_57",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_19"],
      "targets": ["PASCAL_TREE_FRAGMENT_19"]
    },
    {
      "id": "PASCAL_RELATION_58",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_18"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_20"]
    },
    {
      "id": "PASCAL_RELATION_59",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_18"],
      "targets": ["PASCAL_TREE_FRAGMENT_20"]
    },
    {
      "id": "PASCAL_RELATION_60",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_20"],
      "targets": ["PASCAL_TREE_FRAGMENT_20"]
    },
    {
      "id": "PASCAL_RELATION_61",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_18"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_21"]
    },
    {
      "id": "PASCAL_RELATION_62",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_18"],
      "targets": ["PASCAL_TREE_FRAGMENT_21"]
    },
    {
      "id": "PASCAL_RELATION_63",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_21"],
      "targets": ["PASCAL_TREE_FRAGMENT_21"]
    },
    {
      "id": "PASCAL_RELATION_64",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_21"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_22"]
    },
    {
      "id": "PASCAL_RELATION_65",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_21"],
      "targets": ["PASCAL_TREE_FRAGMENT_22"]
    },
    {
      "id": "PASCAL_RELATION_66",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_22"],
      "targets": ["PASCAL_TREE_FRAGMENT_22"]
    },
    {
      "id": "PASCAL_RELATION_67",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_22"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_23"]
    },
    {
      "id": "PASCAL_RELATION_68",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_22"],
      "targets": ["PASCAL_TREE_FRAGMENT_23"]
    },
    {
      "id": "PASCAL_RELATION_69",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_23"],
      "targets": ["PASCAL_TREE_FRAGMENT_23"]
    },
    {
      "id": "PASCAL_RELATION_70",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_16"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_24"]
    },
    {
      "id": "PASCAL_RELATION_71",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_16"],
      "targets": ["PASCAL_TREE_FRAGMENT_24"]
    },
    {
      "id": "PASCAL_RELATION_72",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_24"],
      "targets": ["PASCAL_TREE_FRAGMENT_24"]
    },
    {
      "id": "PASCAL_RELATION_73",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_16"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_25"]
    },
    {
      "id": "PASCAL_RELATION_74",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_16"],
      "targets": ["PASCAL_TREE_FRAGMENT_25"]
    },
    {
      "id": "PASCAL_RELATION_75",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_25"],
      "targets": ["PASCAL_TREE_FRAGMENT_25"]
    },
    {
      "id": "PASCAL_RELATION_76",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_25"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_26"]
    },
    {
      "id": "PASCAL_RELATION_77",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_25"],
      "targets": ["PASCAL_TREE_FRAGMENT_26"]
    },
    {
      "id": "PASCAL_RELATION_78",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_26"],
      "targets": ["PASCAL_TREE_FRAGMENT_26"]
    },
    {
      "id": "PASCAL_RELATION_79",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_26"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_27"]
    },
    {
      "id": "PASCAL_RELATION_80",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_26"],
      "targets": ["PASCAL_TREE_FRAGMENT_27"]
    },
    {
      "id": "PASCAL_RELATION_81",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_27"],
      "targets": ["PASCAL_TREE_FRAGMENT_27"]
    },
    {
      "id": "PASCAL_RELATION_82",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_26"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_28"]
    },
    {
      "id": "PASCAL_RELATION_83",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_26"],
      "targets": ["PASCAL_TREE_FRAGMENT_28"]
    },
    {
      "id": "PASCAL_RELATION_84",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_28"],
      "targets": ["PASCAL_TREE_FRAGMENT_28"]
    },
    {
      "id": "PASCAL_RELATION_85",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_26"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_29"]
    },
    {
      "id": "PASCAL_RELATION_86",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_26"],
      "targets": ["PASCAL_TREE_FRAGMENT_29"]
    },
    {
      "id": "PASCAL_RELATION_87",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_29"],
      "targets": ["PASCAL_TREE_FRAGMENT_29"]
    },
    {
      "id": "PASCAL_RELATION_88",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_29"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_30"]
    },
    {
      "id": "PASCAL_RELATION_89",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_29"],
      "targets": ["PASCAL_TREE_FRAGMENT_30"]
    },
    {
      "id": "PASCAL_RELATION_90",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_30"],
      "targets": ["PASCAL_TREE_FRAGMENT_30"]
    },
    {
      "id": "PASCAL_RELATION_91",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_30"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_31"]
    },
    {
      "id": "PASCAL_RELATION_92",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_30"],
      "targets": ["PASCAL_TREE_FRAGMENT_31"]
    },
    {
      "id": "PASCAL_RELATION_93",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_31"],
      "targets": ["PASCAL_TREE_FRAGMENT_31"]
    },
    {
      "id": "PASCAL_RELATION_94",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_16"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_32"]
    },
    {
      "id": "PASCAL_RELATION_95",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_16"],
      "targets": ["PASCAL_TREE_FRAGMENT_32"]
    },
    {
      "id": "PASCAL_RELATION_96",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_32"],
      "targets": ["PASCAL_TREE_FRAGMENT_32"]
    },
    {
      "id": "PASCAL_RELATION_97",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_16"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_33"]
    },
    {
      "id": "PASCAL_RELATION_98",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_16"],
      "targets": ["PASCAL_TREE_FRAGMENT_33"]
    },
    {
      "id": "PASCAL_RELATION_99",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_33"],
      "targets": ["PASCAL_TREE_FRAGMENT_33"]
    },
    {
      "id": "PASCAL_RELATION_100",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_33"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_34"]
    },
    {
      "id": "PASCAL_RELATION_101",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_33"],
      "targets": ["PASCAL_TREE_FRAGMENT_34"]
    },
    {
      "id": "PASCAL_RELATION_102",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_34"],
      "targets": ["PASCAL_TREE_FRAGMENT_34"]
    },
    {
      "id": "PASCAL_RELATION_103",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_34"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_35"]
    },
    {
      "id": "PASCAL_RELATION_104",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_34"],
      "targets": ["PASCAL_TREE_FRAGMENT_35"]
    },
    {
      "id": "PASCAL_RELATION_105",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_35"],
      "targets": ["PASCAL_TREE_FRAGMENT_35"]
    },
    {
      "id": "PASCAL_RELATION_106",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_34"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_36"]
    },
    {
      "id": "PASCAL_RELATION_107",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_34"],
      "targets": ["PASCAL_TREE_FRAGMENT_36"]
    },
    {
      "id": "PASCAL_RELATION_108",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_36"],
      "targets": ["PASCAL_TREE_FRAGMENT_36"]
    },
    {
      "id": "PASCAL_RELATION_109",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_36"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_37"]
    },
    {
      "id": "PASCAL_RELATION_110",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_36"],
      "targets": ["PASCAL_TREE_FRAGMENT_37"]
    },
    {
      "id": "PASCAL_RELATION_111",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_37"],
      "targets": ["PASCAL_TREE_FRAGMENT_37"]
    },
    {
      "id": "PASCAL_RELATION_112",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_37"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_38"]
    },
    {
      "id": "PASCAL_RELATION_113",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_37"],
      "targets": ["PASCAL_TREE_FRAGMENT_38"]
    },
    {
      "id": "PASCAL_RELATION_114",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_38"],
      "targets": ["PASCAL_TREE_FRAGMENT_38"]
    },
    {
      "id": "PASCAL_RELATION_115",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_36"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_39"]
    },
    {
      "id": "PASCAL_RELATION_116",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_36"],
      "targets": ["PASCAL_TREE_FRAGMENT_39"]
    },
    {
      "id": "PASCAL_RELATION_117",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_39"],
      "targets": ["PASCAL_TREE_FRAGMENT_39"]
    },
    {
      "id": "PASCAL_RELATION_118",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_39"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_40"]
    },
    {
      "id": "PASCAL_RELATION_119",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_39"],
      "targets": ["PASCAL_TREE_FRAGMENT_40"]
    },
    {
      "id": "PASCAL_RELATION_120",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_40"],
      "targets": ["PASCAL_TREE_FRAGMENT_40"]
    },
    {
      "id": "PASCAL_RELATION_121",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_36"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_41"]
    },
    {
      "id": "PASCAL_RELATION_122",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_36"],
      "targets": ["PASCAL_TREE_FRAGMENT_41"]
    },
    {
      "id": "PASCAL_RELATION_123",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_41"],
      "targets": ["PASCAL_TREE_FRAGMENT_41"]
    },
    {
      "id": "PASCAL_RELATION_124",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_41"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_42"]
    },
    {
      "id": "PASCAL_RELATION_125",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_41"],
      "targets": ["PASCAL_TREE_FRAGMENT_42"]
    },
    {
      "id": "PASCAL_RELATION_126",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_42"],
      "targets": ["PASCAL_TREE_FRAGMENT_42"]
    },
    {
      "id": "PASCAL_RELATION_127",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_42"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_43"]
    },
    {
      "id": "PASCAL_RELATION_128",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_42"],
      "targets": ["PASCAL_TREE_FRAGMENT_43"]
    },
    {
      "id": "PASCAL_RELATION_129",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_43"],
      "targets": ["PASCAL_TREE_FRAGMENT_43"]
    },
    {
      "id": "PASCAL_RELATION_130",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_34"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_44"]
    },
    {
      "id": "PASCAL_RELATION_131",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_34"],
      "targets": ["PASCAL_TREE_FRAGMENT_44"]
    },
    {
      "id": "PASCAL_RELATION_132",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_44"],
      "targets": ["PASCAL_TREE_FRAGMENT_44"]
    },
    {
      "id": "PASCAL_RELATION_133",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_34"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_45"]
    },
    {
      "id": "PASCAL_RELATION_134",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_34"],
      "targets": ["PASCAL_TREE_FRAGMENT_45"]
    },
    {
      "id": "PASCAL_RELATION_135",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_45"],
      "targets": ["PASCAL_TREE_FRAGMENT_45"]
    },
    {
      "id": "PASCAL_RELATION_136",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_45"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_46"]
    },
    {
      "id": "PASCAL_RELATION_137",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_45"],
      "targets": ["PASCAL_TREE_FRAGMENT_46"]
    },
    {
      "id": "PASCAL_RELATION_138",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_46"],
      "targets": ["PASCAL_TREE_FRAGMENT_46"]
    },
    {
      "id": "PASCAL_RELATION_139",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_46"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_47"]
    },
    {
      "id": "PASCAL_RELATION_140",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_46"],
      "targets": ["PASCAL_TREE_FRAGMENT_47"]
    },
    {
      "id": "PASCAL_RELATION_141",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_47"],
      "targets": ["PASCAL_TREE_FRAGMENT_47"]
    },
    {
      "id": "PASCAL_RELATION_142",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_46"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_48"]
    },
    {
      "id": "PASCAL_RELATION_143",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_46"],
      "targets": ["PASCAL_TREE_FRAGMENT_48"]
    },
    {
      "id": "PASCAL_RELATION_144",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_48"],
      "targets": ["PASCAL_TREE_FRAGMENT_48"]
    },
    {
      "id": "PASCAL_RELATION_145",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_48"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_49"]
    },
    {
      "id": "PASCAL_RELATION_146",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_48"],
      "targets": ["PASCAL_TREE_FRAGMENT_49"]
    },
    {
      "id": "PASCAL_RELATION_147",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_49"],
      "targets": ["PASCAL_TREE_FRAGMENT_49"]
    },
    {
      "id": "PASCAL_RELATION_148",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_49"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_50"]
    },
    {
      "id": "PASCAL_RELATION_149",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_49"],
      "targets": ["PASCAL_TREE_FRAGMENT_50"]
    },
    {
      "id": "PASCAL_RELATION_150",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_50"],
      "targets": ["PASCAL_TREE_FRAGMENT_50"]
    },
    {
      "id": "PASCAL_RELATION_151",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_50"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_51"]
    },
    {
      "id": "PASCAL_RELATION_152",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_50"],
      "targets": ["PASCAL_TREE_FRAGMENT_51"]
    },
    {
      "id": "PASCAL_RELATION_153",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_51"],
      "targets": ["PASCAL_TREE_FRAGMENT_51"]
    },
    {
      "id": "PASCAL_RELATION_154",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_50"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_52"]
    },
    {
      "id": "PASCAL_RELATION_155",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_50"],
      "targets": ["PASCAL_TREE_FRAGMENT_52"]
    },
    {
      "id": "PASCAL_RELATION_156",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_52"],
      "targets": ["PASCAL_TREE_FRAGMENT_52"]
    },
    {
      "id": "PASCAL_RELATION_157",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_50"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_53"]
    },
    {
      "id": "PASCAL_RELATION_158",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_50"],
      "targets": ["PASCAL_TREE_FRAGMENT_53"]
    },
    {
      "id": "PASCAL_RELATION_159",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_53"],
      "targets": ["PASCAL_TREE_FRAGMENT_53"]
    },
    {
      "id": "PASCAL_RELATION_160",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_53"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_54"]
    },
    {
      "id": "PASCAL_RELATION_161",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_53"],
      "targets": ["PASCAL_TREE_FRAGMENT_54"]
    },
    {
      "id": "PASCAL_RELATION_162",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_54"],
      "targets": ["PASCAL_TREE_FRAGMENT_54"]
    },
    {
      "id": "PASCAL_RELATION_163",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_54"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_55"]
    },
    {
      "id": "PASCAL_RELATION_164",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_54"],
      "targets": ["PASCAL_TREE_FRAGMENT_55"]
    },
    {
      "id": "PASCAL_RELATION_165",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_55"],
      "targets": ["PASCAL_TREE_FRAGMENT_55"]
    },
    {
      "id": "PASCAL_RELATION_166",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_53"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_56"]
    },
    {
      "id": "PASCAL_RELATION_167",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_53"],
      "targets": ["PASCAL_TREE_FRAGMENT_56"]
    },
    {
      "id": "PASCAL_RELATION_168",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_56"],
      "targets": ["PASCAL_TREE_FRAGMENT_56"]
    },
    {
      "id": "PASCAL_RELATION_169",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_53"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_57"]
    },
    {
      "id": "PASCAL_RELATION_170",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_53"],
      "targets": ["PASCAL_TREE_FRAGMENT_57"]
    },
    {
      "id": "PASCAL_RELATION_171",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_57"],
      "targets": ["PASCAL_TREE_FRAGMENT_57"]
    },
    {
      "id": "PASCAL_RELATION_172",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_57"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_58"]
    },
    {
      "id": "PASCAL_RELATION_173",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_57"],
      "targets": ["PASCAL_TREE_FRAGMENT_58"]
    },
    {
      "id": "PASCAL_RELATION_174",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_58"],
      "targets": ["PASCAL_TREE_FRAGMENT_58"]
    },
    {
      "id": "PASCAL_RELATION_175",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_48"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_59"]
    },
    {
      "id": "PASCAL_RELATION_176",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_48"],
      "targets": ["PASCAL_TREE_FRAGMENT_59"]
    },
    {
      "id": "PASCAL_RELATION_177",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_59"],
      "targets": ["PASCAL_TREE_FRAGMENT_59"]
    },
    {
      "id": "PASCAL_RELATION_178",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_48"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_60"]
    },
    {
      "id": "PASCAL_RELATION_179",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_48"],
      "targets": ["PASCAL_TREE_FRAGMENT_60"]
    },
    {
      "id": "PASCAL_RELATION_180",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_60"],
      "targets": ["PASCAL_TREE_FRAGMENT_60"]
    },
    {
      "id": "PASCAL_RELATION_181",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_60"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_61"]
    },
    {
      "id": "PASCAL_RELATION_182",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_60"],
      "targets": ["PASCAL_TREE_FRAGMENT_61"]
    },
    {
      "id": "PASCAL_RELATION_183",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_61"],
      "targets": ["PASCAL_TREE_FRAGMENT_61"]
    },
    {
      "id": "PASCAL_RELATION_184",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_61"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_62"]
    },
    {
      "id": "PASCAL_RELATION_185",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_61"],
      "targets": ["PASCAL_TREE_FRAGMENT_62"]
    },
    {
      "id": "PASCAL_RELATION_186",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_62"],
      "targets": ["PASCAL_TREE_FRAGMENT_62"]
    },
    {
      "id": "PASCAL_RELATION_187",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_61"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_63"]
    },
    {
      "id": "PASCAL_RELATION_188",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_61"],
      "targets": ["PASCAL_TREE_FRAGMENT_63"]
    },
    {
      "id": "PASCAL_RELATION_189",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_63"],
      "targets": ["PASCAL_TREE_FRAGMENT_63"]
    },
    {
      "id": "PASCAL_RELATION_190",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_61"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_64"]
    },
    {
      "id": "PASCAL_RELATION_191",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_61"],
      "targets": ["PASCAL_TREE_FRAGMENT_64"]
    },
    {
      "id": "PASCAL_RELATION_192",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_64"],
      "targets": ["PASCAL_TREE_FRAGMENT_64"]
    },
    {
      "id": "PASCAL_RELATION_193",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_64"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_65"]
    },
    {
      "id": "PASCAL_RELATION_194",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_64"],
      "targets": ["PASCAL_TREE_FRAGMENT_65"]
    },
    {
      "id": "PASCAL_RELATION_195",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_65"],
      "targets": ["PASCAL_TREE_FRAGMENT_65"]
    },
    {
      "id": "PASCAL_RELATION_196",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_65"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_66"]
    },
    {
      "id": "PASCAL_RELATION_197",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_65"],
      "targets": ["PASCAL_TREE_FRAGMENT_66"]
    },
    {
      "id": "PASCAL_RELATION_198",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_66"],
      "targets": ["PASCAL_TREE_FRAGMENT_66"]
    },
    {
      "id": "PASCAL_RELATION_199",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_64"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_67"]
    },
    {
      "id": "PASCAL_RELATION_200",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_64"],
      "targets": ["PASCAL_TREE_FRAGMENT_67"]
    },
    {
      "id": "PASCAL_RELATION_201",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_67"],
      "targets": ["PASCAL_TREE_FRAGMENT_67"]
    },
    {
      "id": "PASCAL_RELATION_202",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_64"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_68"]
    },
    {
      "id": "PASCAL_RELATION_203",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_64"],
      "targets": ["PASCAL_TREE_FRAGMENT_68"]
    },
    {
      "id": "PASCAL_RELATION_204",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_68"],
      "targets": ["PASCAL_TREE_FRAGMENT_68"]
    },
    {
      "id": "PASCAL_RELATION_205",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_68"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_69"]
    },
    {
      "id": "PASCAL_RELATION_206",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_68"],
      "targets": ["PASCAL_TREE_FRAGMENT_69"]
    },
    {
      "id": "PASCAL_RELATION_207",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_69"],
      "targets": ["PASCAL_TREE_FRAGMENT_69"]
    },
    {
      "id": "PASCAL_RELATION_208",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_69"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_70"]
    },
    {
      "id": "PASCAL_RELATION_209",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_69"],
      "targets": ["PASCAL_TREE_FRAGMENT_70"]
    },
    {
      "id": "PASCAL_RELATION_210",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_70"],
      "targets": ["PASCAL_TREE_FRAGMENT_70"]
    },
    {
      "id": "PASCAL_RELATION_211",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_48"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_71"]
    },
    {
      "id": "PASCAL_RELATION_212",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_48"],
      "targets": ["PASCAL_TREE_FRAGMENT_71"]
    },
    {
      "id": "PASCAL_RELATION_213",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_71"],
      "targets": ["PASCAL_TREE_FRAGMENT_71"]
    },
    {
      "id": "PASCAL_RELATION_214",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_48"],
      "targets": ["PASCAL_TREE_FRAGMENT_72"]
    },
    {
      "id": "PASCAL_RELATION_215",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_46"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_72"]
    },
    {
      "id": "PASCAL_RELATION_216",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_46"],
      "targets": ["PASCAL_TREE_FRAGMENT_73"]
    },
    {
      "id": "PASCAL_RELATION_217",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_72"],
      "targets": ["PASCAL_TREE_FRAGMENT_73"]
    },
    {
      "id": "PASCAL_RELATION_218",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_16"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_73"]
    },
    {
      "id": "PASCAL_RELATION_219",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_16"],
      "targets": ["PASCAL_TREE_FRAGMENT_74"]
    },
    {
      "id": "PASCAL_RELATION_220",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_73"],
      "targets": ["PASCAL_TREE_FRAGMENT_74"]
    },
    {
      "id": "PASCAL_RELATION_221",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_16"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_74"]
    },
    {
      "id": "PASCAL_RELATION_222",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_16"],
      "targets": ["PASCAL_TREE_FRAGMENT_75"]
    },
    {
      "id": "PASCAL_RELATION_223",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_74"],
      "targets": ["PASCAL_TREE_FRAGMENT_75"]
    },
    {
      "id": "PASCAL_RELATION_224",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_74"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_75"]
    },
    {
      "id": "PASCAL_RELATION_225",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_75"],
      "targets": ["PASCAL_TREE_FRAGMENT_76"]
    },
    {
      "id": "PASCAL_RELATION_226",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_75"],
      "targets": ["PASCAL_TREE_FRAGMENT_76"]
    },
    {
      "id": "PASCAL_RELATION_227",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_75"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_76"]
    },
    {
      "id": "PASCAL_RELATION_228",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_76"],
      "targets": ["PASCAL_TREE_FRAGMENT_77"]
    },
    {
      "id": "PASCAL_RELATION_229",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_76"],
      "targets": ["PASCAL_TREE_FRAGMENT_77"]
    },
    {
      "id": "PASCAL_RELATION_230",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_75"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_77"]
    },
    {
      "id": "PASCAL_RELATION_231",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_76"],
      "targets": ["PASCAL_TREE_FRAGMENT_78"]
    },
    {
      "id": "PASCAL_RELATION_232",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_77"],
      "targets": ["PASCAL_TREE_FRAGMENT_78"]
    },
    {
      "id": "PASCAL_RELATION_233",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_75"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_78"]
    },
    {
      "id": "PASCAL_RELATION_234",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_76"],
      "targets": ["PASCAL_TREE_FRAGMENT_79"]
    },
    {
      "id": "PASCAL_RELATION_235",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_78"],
      "targets": ["PASCAL_TREE_FRAGMENT_79"]
    },
    {
      "id": "PASCAL_RELATION_236",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_78"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_79"]
    },
    {
      "id": "PASCAL_RELATION_237",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_79"],
      "targets": ["PASCAL_TREE_FRAGMENT_80"]
    },
    {
      "id": "PASCAL_RELATION_238",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_79"],
      "targets": ["PASCAL_TREE_FRAGMENT_80"]
    },
    {
      "id": "PASCAL_RELATION_239",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_75"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_80"]
    },
    {
      "id": "PASCAL_RELATION_240",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_76"],
      "targets": ["PASCAL_TREE_FRAGMENT_81"]
    },
    {
      "id": "PASCAL_RELATION_241",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_80"],
      "targets": ["PASCAL_TREE_FRAGMENT_81"]
    },
    {
      "id": "PASCAL_RELATION_242",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_16"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_81"]
    },
    {
      "id": "PASCAL_RELATION_243",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_16"],
      "targets": ["PASCAL_TREE_FRAGMENT_82"]
    },
    {
      "id": "PASCAL_RELATION_244",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_81"],
      "targets": ["PASCAL_TREE_FRAGMENT_82"]
    },
    {
      "id": "PASCAL_RELATION_245",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_16"],
      "targets": ["PASCAL_TREE_FRAGMENT_83"]
    },
    {
      "id": "PASCAL_RELATION_246",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_14"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_82"]
    },
    {
      "id": "PASCAL_RELATION_247",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_14"],
      "targets": ["PASCAL_TREE_FRAGMENT_84"]
    },
    {
      "id": "PASCAL_RELATION_248",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_82"],
      "targets": ["PASCAL_TREE_FRAGMENT_84"]
    },
    {
      "id": "PASCAL_RELATION_249",
      "type": "CONTAINS",
      "sources": ["PASCAL_SOURCE_FRAGMENT_14"],
      "targets": ["PASCAL_SOURCE_FRAGMENT_83"]
    },
    {
      "id": "PASCAL_RELATION_250",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_14"],
      "targets": ["PASCAL_TREE_FRAGMENT_85"]
    },
    {
      "id": "PASCAL_RELATION_251",
      "type": "MAPS_TO",
      "sources": ["PASCAL_SOURCE_FRAGMENT_83"],
      "targets": ["PASCAL_TREE_FRAGMENT_85"]
    },
    {
      "id": "PASCAL_RELATION_252",
      "type": "CONTAINS",
      "sources": ["PASCAL_TREE_FRAGMENT_0"],
      "targets": ["PASCAL_TREE_FRAGMENT_86"]
    },
    {
      "id": "PASCAL_RELATION_253",
      "type": "CONTAINS",
      "sources": ["PASCAL_JASMIN_TEMPLATE_26"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_0"]
    },
    {
      "id": "PASCAL_RELATION_254",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_7"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_0"]
    },
    {
      "id": "PASCAL_RELATION_255",
      "type": "CONTAINS",
      "sources": ["PASCAL_JASMIN_TEMPLATE_26"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_1"]
    },
    {
      "id": "PASCAL_RELATION_256",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_9"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_1"]
    },
    {
      "id": "PASCAL_RELATION_257",
      "type": "CONTAINS",
      "sources": ["PASCAL_JASMIN_TEMPLATE_4"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_2"]
    },
    {
      "id": "PASCAL_RELATION_258",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_21"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_2"]
    },
    {
      "id": "PASCAL_RELATION_259",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_22"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_2"]
    },
    {
      "id": "PASCAL_RELATION_260",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_23"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_2"]
    },
    {
      "id": "PASCAL_RELATION_261",
      "type": "CONTAINS",
      "sources": ["PASCAL_JASMIN_TEMPLATE_4"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_3"]
    },
    {
      "id": "PASCAL_RELATION_262",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_19"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_3"]
    },
    {
      "id": "PASCAL_RELATION_263",
      "type": "CONTAINS",
      "sources": ["PASCAL_JASMIN_TEMPLATE_25"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_4"]
    },
    {
      "id": "PASCAL_RELATION_264",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_17"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_4"]
    },
    {
      "id": "PASCAL_RELATION_265",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_18"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_4"]
    },
    {
      "id": "PASCAL_RELATION_266",
      "type": "CONTAINS",
      "sources": ["PASCAL_JASMIN_TEMPLATE_7"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_5"]
    },
    {
      "id": "PASCAL_RELATION_267",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_29"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_5"]
    },
    {
      "id": "PASCAL_RELATION_268",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_30"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_5"]
    },
    {
      "id": "PASCAL_RELATION_269",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_31"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_5"]
    },
    {
      "id": "PASCAL_RELATION_270",
      "type": "CONTAINS",
      "sources": ["PASCAL_JASMIN_TEMPLATE_7"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_6"]
    },
    {
      "id": "PASCAL_RELATION_271",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_27"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_6"]
    },
    {
      "id": "PASCAL_RELATION_272",
      "type": "CONTAINS",
      "sources": ["PASCAL_JASMIN_TEMPLATE_25"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_7"]
    },
    {
      "id": "PASCAL_RELATION_273",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_25"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_7"]
    },
    {
      "id": "PASCAL_RELATION_274",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_26"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_7"]
    },
    {
      "id": "PASCAL_RELATION_275",
      "type": "CONTAINS",
      "sources": ["PASCAL_JASMIN_TEMPLATE_10"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_8"]
    },
    {
      "id": "PASCAL_RELATION_276",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_37"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_8"]
    },
    {
      "id": "PASCAL_RELATION_277",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_38"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_8"]
    },
    {
      "id": "PASCAL_RELATION_278",
      "type": "CONTAINS",
      "sources": ["PASCAL_JASMIN_TEMPLATE_10"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_9"]
    },
    {
      "id": "PASCAL_RELATION_279",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_41"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_9"]
    },
    {
      "id": "PASCAL_RELATION_280",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_42"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_9"]
    },
    {
      "id": "PASCAL_RELATION_281",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_43"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_9"]
    },
    {
      "id": "PASCAL_RELATION_282",
      "type": "CONTAINS",
      "sources": ["PASCAL_JASMIN_TEMPLATE_22"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_10"]
    },
    {
      "id": "PASCAL_RELATION_283",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_36"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_10"]
    },
    {
      "id": "PASCAL_RELATION_284",
      "type": "CONTAINS",
      "sources": ["PASCAL_JASMIN_TEMPLATE_13"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_11"]
    },
    {
      "id": "PASCAL_RELATION_285",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_54"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_11"]
    },
    {
      "id": "PASCAL_RELATION_286",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_55"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_11"]
    },
    {
      "id": "PASCAL_RELATION_287",
      "type": "CONTAINS",
      "sources": ["PASCAL_JASMIN_TEMPLATE_13"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_12"]
    },
    {
      "id": "PASCAL_RELATION_288",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_57"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_12"]
    },
    {
      "id": "PASCAL_RELATION_289",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_58"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_12"]
    },
    {
      "id": "PASCAL_RELATION_290",
      "type": "CONTAINS",
      "sources": ["PASCAL_JASMIN_TEMPLATE_15"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_13"]
    },
    {
      "id": "PASCAL_RELATION_291",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_53"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_13"]
    },
    {
      "id": "PASCAL_RELATION_292",
      "type": "CONTAINS",
      "sources": ["PASCAL_JASMIN_TEMPLATE_15"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_14"]
    },
    {
      "id": "PASCAL_RELATION_293",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_51"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_14"]
    },
    {
      "id": "PASCAL_RELATION_294",
      "type": "CONTAINS",
      "sources": ["PASCAL_JASMIN_TEMPLATE_21"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_15"]
    },
    {
      "id": "PASCAL_RELATION_295",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_49"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_15"]
    },
    {
      "id": "PASCAL_RELATION_296",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_50"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_15"]
    },
    {
      "id": "PASCAL_RELATION_297",
      "type": "CONTAINS",
      "sources": ["PASCAL_JASMIN_TEMPLATE_18"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_16"]
    },
    {
      "id": "PASCAL_RELATION_298",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_65"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_16"]
    },
    {
      "id": "PASCAL_RELATION_299",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_66"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_16"]
    },
    {
      "id": "PASCAL_RELATION_300",
      "type": "CONTAINS",
      "sources": ["PASCAL_JASMIN_TEMPLATE_18"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_17"]
    },
    {
      "id": "PASCAL_RELATION_301",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_68"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_17"]
    },
    {
      "id": "PASCAL_RELATION_302",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_69"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_17"]
    },
    {
      "id": "PASCAL_RELATION_303",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_70"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_17"]
    },
    {
      "id": "PASCAL_RELATION_304",
      "type": "CONTAINS",
      "sources": ["PASCAL_JASMIN_TEMPLATE_20"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_18"]
    },
    {
      "id": "PASCAL_RELATION_305",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_64"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_18"]
    },
    {
      "id": "PASCAL_RELATION_306",
      "type": "CONTAINS",
      "sources": ["PASCAL_JASMIN_TEMPLATE_20"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_19"]
    },
    {
      "id": "PASCAL_RELATION_307",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_62"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_19"]
    },
    {
      "id": "PASCAL_RELATION_308",
      "type": "CONTAINS",
      "sources": ["PASCAL_JASMIN_TEMPLATE_21"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_20"]
    },
    {
      "id": "PASCAL_RELATION_309",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_60"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_20"]
    },
    {
      "id": "PASCAL_RELATION_310",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_61"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_20"]
    },
    {
      "id": "PASCAL_RELATION_311",
      "type": "CONTAINS",
      "sources": ["PASCAL_JASMIN_TEMPLATE_22"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_21"]
    },
    {
      "id": "PASCAL_RELATION_312",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_45"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_21"]
    },
    {
      "id": "PASCAL_RELATION_313",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_46"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_21"]
    },
    {
      "id": "PASCAL_RELATION_314",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_48"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_21"]
    },
    {
      "id": "PASCAL_RELATION_315",
      "type": "CONTAINS",
      "sources": ["PASCAL_JASMIN_TEMPLATE_25"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_22"]
    },
    {
      "id": "PASCAL_RELATION_316",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_33"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_22"]
    },
    {
      "id": "PASCAL_RELATION_317",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_34"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_22"]
    },
    {
      "id": "PASCAL_RELATION_318",
      "type": "CONTAINS",
      "sources": ["PASCAL_JASMIN_TEMPLATE_24"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_23"]
    },
    {
      "id": "PASCAL_RELATION_319",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_79"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_23"]
    },
    {
      "id": "PASCAL_RELATION_320",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_80"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_23"]
    },
    {
      "id": "PASCAL_RELATION_321",
      "type": "CONTAINS",
      "sources": ["PASCAL_JASMIN_TEMPLATE_25"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_24"]
    },
    {
      "id": "PASCAL_RELATION_322",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_75"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_24"]
    },
    {
      "id": "PASCAL_RELATION_323",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_76"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_24"]
    },
    {
      "id": "PASCAL_RELATION_324",
      "type": "CONTAINS",
      "sources": ["PASCAL_JASMIN_TEMPLATE_26"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_25"]
    },
    {
      "id": "PASCAL_RELATION_325",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_14"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_25"]
    },
    {
      "id": "PASCAL_RELATION_326",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_16"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_25"]
    },
    {
      "id": "PASCAL_RELATION_327",
      "type": "CONTAINS",
      "sources": ["PASCAL_JASMIN_FRAGMENT"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_26"]
    },
    {
      "id": "PASCAL_RELATION_328",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_0"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_26"]
    },
    {
      "id": "PASCAL_RELATION_329",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_2"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_26"]
    },
    {
      "id": "PASCAL_RELATION_330",
      "type": "CONTAINS",
      "sources": ["PASCAL_JASMIN_TEMPLATE_10"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_27"]
    },
    {
      "id": "PASCAL_RELATION_331",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_39"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_27"]
    },
    {
      "id": "PASCAL_RELATION_332",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_40"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_27"]
    },
    {
      "id": "PASCAL_RELATION_333",
      "type": "CONTAINS",
      "sources": ["PASCAL_JASMIN_TEMPLATE_13"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_28"]
    },
    {
      "id": "PASCAL_RELATION_334",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_56"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_28"]
    },
    {
      "id": "PASCAL_RELATION_335",
      "type": "CONTAINS",
      "sources": ["PASCAL_JASMIN_TEMPLATE_18"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_29"]
    },
    {
      "id": "PASCAL_RELATION_336",
      "type": "MAPS_TO",
      "sources": ["PASCAL_TREE_FRAGMENT_67"],
      "targets": ["PASCAL_JASMIN_TEMPLATE_29"]
    }
  ],
  "optimizationSteps": []
}
`;export{e as default};