.class public funcs
.super java/lang/Object

.method public <init>()V
    aload_0
    invokespecial java/lang/Object/<init>()V
    return
.end method

.method public static add(II)I
    .limit stack 100
    .limit locals 100

    iload 0
    iload 1
    iadd
    istore 2

    iload 2
    ireturn
.end method

.method public static main([Ljava/lang/String;)V
    .limit stack 100
    .limit locals 100

    getstatic java/lang/System/out Ljava/io/PrintStream;
    ldc "Result:"
    invokevirtual java/io/PrintStream/println(Ljava/lang/String;)V
    ldc 5
    ldc 10
    invokestatic funcs/add(II)I
    pop

    return
.end method