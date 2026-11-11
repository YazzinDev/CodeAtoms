lexer grammar PascalLexer;

// --- Keywords ---
PROGRAM     : 'program';
VAR         : 'var';
BEGIN       : 'begin';
END         : 'end';
FUNCTION    : 'function';
PROCEDURE   : 'procedure';
IF          : 'if';
THEN        : 'then';
ELSE        : 'else';
WHILE       : 'while';
DO          : 'do';
WRITELN     : 'writeln';

// --- Types & Boolean Literals ---
TYPE_INT    : 'integer';
TYPE_REAL   : 'double';
TYPE_BOOL   : 'boolean';
TYPE_STRING : 'string';
TRUE        : 'true';
FALSE       : 'false';

// --- Word Operators ---
MOD         : 'mod';
AND         : 'and';
OR          : 'or';
NOT         : 'not';

// --- Symbols ---
PLUS        : '+';
MINUS       : '-';
MULT        : '*';
DIV         : '/';
ASSIGN      : ':=';
EQUAL       : '=';
NEQ         : '<>';
LESS        : '<';
LEQ         : '<=';
GREATER     : '>';
GEQ         : '>=';
LPAREN      : '(';
RPAREN      : ')';
SEMICOLON   : ';';
COLON       : ':';
DOT         : '.';
COMMA       : ',';

// --- Literals ---
DOUBLE_LIT  : [0-9]+ '.' [0-9]+;
INTEGER_LIT : [0-9]+;
STRING_LIT  : '\'' .*? '\'';

// --- Identifiers ---
ID          : [a-zA-Z_] [a-zA-Z_0-9]*;

// --- Whitespace & Comments ---
WS              : [ \t\r\n]+    -> skip;
LINE_COMMENT    : '//' ~[\r\n]* -> skip;
BLOCK_COMMENT_1 : '(*' .*? '*)' -> skip;
BLOCK_COMMENT_2 : '{' .*? '}'   -> skip;