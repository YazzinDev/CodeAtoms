.class public test29
.super java/lang/Object

.field public static a I
.field public static b I
.field public static c I
.field public static d I
.field public static e I

.method public <init>()V
    aload_0
    invokespecial java/lang/Object/<init>()V
    return
.end method

.method public static main([Ljava/lang/String;)V
    .limit stack 100
    .limit locals 100

    ldc 1
    putstatic test29/a I
    ldc 2
    putstatic test29/b I
    ldc 3
    putstatic test29/c I
    ldc 4
    putstatic test29/d I
    ldc 5
    putstatic test29/e I
    getstatic java/lang/System/out Ljava/io/PrintStream;
    getstatic test29/a I
    getstatic test29/b I
    iadd
    getstatic test29/c I
    iadd
    getstatic test29/d I
    iadd
    getstatic test29/e I
    iadd
    invokevirtual java/io/PrintStream/println(I)V

    return
.end method
