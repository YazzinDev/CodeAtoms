lexer grammar JackLexer;

// Keywords
CLASS       : 'class';
CONSTRUCTOR : 'constructor';
FUNCTION    : 'function';
METHOD      : 'method';
FIELD       : 'field';
STATIC      : 'static';
VAR         : 'var';
INT         : 'int';
CHAR        : 'char';
BOOLEAN     : 'boolean';
VOID        : 'void';
TRUE        : 'true';
FALSE       : 'false';
NULL        : 'null';
THIS        : 'this';
LET         : 'let';
DO          : 'do';
IF          : 'if';
ELSE        : 'else';
WHILE       : 'while';
RETURN      : 'return';

// Symbols
LEFT_BRACE    : '{';
RIGHT_BRACE   : '}';
LEFT_PAREN    : '(';
RIGHT_PAREN   : ')';
LEFT_BRACKET  : '[';
RIGHT_BRACKET : ']';
DOT           : '.';
COMMA         : ',';
SEMICOLON     : ';';
PLUS          : '+';
MINUS         : '-';
STAR          : '*';
SLASH         : '/';
AMPERSAND     : '&';
PIPE          : '|';
LESS          : '<';
GREATER       : '>';
EQUAL         : '=';
TILDE         : '~';

// Literals and identifiers
INTEGER_CONSTANT : [0-9]+;
STRING_CONSTANT  : '"' ~["\r\n]* '"';
IDENTIFIER       : [a-zA-Z_] [a-zA-Z_0-9]*;

// Whitespace and comments
WHITESPACE    : [ \t\r\n]+    -> skip;
LINE_COMMENT  : '//' ~[\r\n]* -> skip;
BLOCK_COMMENT : '/*' .*? '*/' -> skip;
