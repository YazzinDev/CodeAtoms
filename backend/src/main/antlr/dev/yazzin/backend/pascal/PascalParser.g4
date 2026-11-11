parser grammar PascalParser;

options { tokenVocab = PascalLexer; }

programFile
    : PROGRAM ID SEMICOLON
      varDeclarationBlock?
      functionDeclaration*
      mainBlock
      EOF
    ;

mainBlock
    : BEGIN statementList END DOT
    ;

// --- Variable Declarations ---
varDeclarationBlock
    : VAR varDeclaration+
    ;

varDeclaration
    : ID (COMMA ID)* COLON typeDecl (EQUAL expression)? SEMICOLON
    ;

typeDecl
    : TYPE_INT | TYPE_REAL | TYPE_BOOL | TYPE_STRING
    ;

// --- Functions & Procedures ---
functionDeclaration
    : functionDecl
    | procedureDecl
    ;

functionDecl
    : FUNCTION ID LPAREN paramList? RPAREN COLON typeDecl SEMICOLON
      varDeclarationBlock?
      BEGIN
      statementList
      END SEMICOLON
    ;

procedureDecl
    : PROCEDURE ID (LPAREN paramList? RPAREN)? SEMICOLON
      varDeclarationBlock?
      BEGIN
      statementList
      END SEMICOLON
    ;

paramList
    : param (SEMICOLON param)*
    ;

param
    : ID (COMMA ID)* COLON typeDecl
    ;

// --- Statements ---
statementList
    : statement (SEMICOLON statement)* SEMICOLON?
    ;

statement
    : assignment
    | functionCall
    | compoundStatement
    | ifStatement
    | whileStatement
    | writelnStatement
    | /* empty statement */
    ;

assignment
    : ID ASSIGN expression
    ;

compoundStatement
    : BEGIN statementList END
    ;

ifStatement
    : IF expression THEN statement (ELSE statement)?
    ;

whileStatement
    : WHILE expression DO statement
    ;

writelnStatement
    : WRITELN LPAREN expression RPAREN
    ;

// --- Expressions ---
expression
    : LPAREN expression RPAREN                              # ParenthesesExpr
    | op=(PLUS | MINUS | NOT) expression                    # UnaryExpr
    | expression op=(MULT | DIV | MOD | AND) expression     # MultiplicativeExpr
    | expression op=(PLUS | MINUS | OR) expression          # AdditiveExpr
    | expression relOp expression                           # RelationalExpr
    | ID LPAREN argList? RPAREN                             # FunctionCallExpr
    | ID                                                    # IdentifierExpr
    | literal                                               # LiteralExpr
    ;

functionCall
    : ID LPAREN argList? RPAREN
    ;

argList
    : expression (COMMA expression)*
    ;

relOp
    : EQUAL | NEQ | LESS | LEQ | GREATER | GEQ
    ;

literal
    : INTEGER_LIT | DOUBLE_LIT | STRING_LIT | TRUE | FALSE
    ;