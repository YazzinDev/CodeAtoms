.class public test28
.super java/lang/Object

.method public <init>()V
    aload_0
    invokespecial java/lang/Object/<init>()V
    return
.end method

.method public static sum(IIIII)I
    .limit stack 100
    .limit locals 100

    iload 0
    iload 1
    iadd
    iload 2
    iadd
    iload 3
    iadd
    iload 4
    iadd
    istore 5
    iload 5
    ireturn
.end method

.method public static main([Ljava/lang/String;)V
    .limit stack 100
    .limit locals 100

    getstatic java/lang/System/out Ljava/io/PrintStream;
    ldc 1
    ldc 2
    ldc 3
    ldc 4
    ldc 5
    invokestatic test28/sum(IIIII)I
    invokevirtual java/io/PrintStream/println(I)V

    return
.end method
