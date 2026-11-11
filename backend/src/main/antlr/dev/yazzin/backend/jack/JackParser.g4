parser grammar JackParser;

options {
    tokenVocab = JackLexer;
}

compilationUnit
    : classDeclaration EOF
    ;

classDeclaration
    : CLASS IDENTIFIER LEFT_BRACE classVarDec* subroutineDec* RIGHT_BRACE
    ;

classVarDec
    : (STATIC | FIELD) type IDENTIFIER (COMMA IDENTIFIER)* SEMICOLON
    ;

type
    : INT | CHAR | BOOLEAN | IDENTIFIER
    ;

subroutineDec
    : (CONSTRUCTOR | FUNCTION | METHOD) returnType IDENTIFIER LEFT_PAREN parameterList RIGHT_PAREN subroutineBody
    ;

returnType
    : VOID | type
    ;

parameterList
    : (parameter (COMMA parameter)*)?
    ;

parameter
    : type IDENTIFIER
    ;

subroutineBody
    : LEFT_BRACE varDec* statements RIGHT_BRACE
    ;

varDec
    : VAR type IDENTIFIER (COMMA IDENTIFIER)* SEMICOLON
    ;


statements
    : statement*
    ;

statement
    : letStatement | ifStatement | whileStatement | doStatement | returnStatement
    ;

letStatement
    : LET IDENTIFIER (LEFT_BRACKET expression RIGHT_BRACKET)? EQUAL expression SEMICOLON
    ;

ifStatement
    : IF LEFT_PAREN expression RIGHT_PAREN LEFT_BRACE statements RIGHT_BRACE (ELSE LEFT_BRACE statements RIGHT_BRACE)?
    ;

whileStatement
    : WHILE LEFT_PAREN expression RIGHT_PAREN LEFT_BRACE statements RIGHT_BRACE
    ;

doStatement
    : DO subroutineCall SEMICOLON
    ;

returnStatement
    : RETURN expression? SEMICOLON
    ;


expression
    : term (binaryOp term)*
    ;

term
    : INTEGER_CONSTANT                                      # IntegerTerm
    | STRING_CONSTANT                                       # StringTerm
    | keywordConstant                                       # KeywordTerm
    | IDENTIFIER LEFT_BRACKET expression RIGHT_BRACKET       # ArrayTerm
    | subroutineCall                                        # CallTerm
    | IDENTIFIER                                            # VariableTerm
    | LEFT_PAREN expression RIGHT_PAREN                      # ParenthesizedTerm
    | unaryOp term                                          # UnaryTerm
    ;
keywordConstant
    : TRUE | FALSE | NULL | THIS
    ;

subroutineCall
    : (IDENTIFIER DOT)? IDENTIFIER LEFT_PAREN expressionList RIGHT_PAREN
    ;

expressionList
    : (expression (COMMA expression)*)?
    ;

binaryOp
    : PLUS | MINUS | STAR | SLASH | AMPERSAND | PIPE | LESS | GREATER | EQUAL
    ;

unaryOp
    : MINUS | TILDE
    ;

