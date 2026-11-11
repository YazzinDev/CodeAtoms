.class public math
.super java/lang/Object

.field public static x I

.method public <init>()V
    aload_0
    invokespecial java/lang/Object/<init>()V
    return
.end method

.method public static main([Ljava/lang/String;)V
    .limit stack 100
    .limit locals 100

    ldc 10
    ldc 5
    ldc 2
    imul
    iadd
    putstatic math/x I
    getstatic java/lang/System/out Ljava/io/PrintStream;
    ldc "Result calculated"
    invokevirtual java/io/PrintStream/println(Ljava/lang/String;)V

    return
.end method