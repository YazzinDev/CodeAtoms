.class public test27
.super java/lang/Object

.field public static x I

.method public <init>()V
    aload_0
    invokespecial java/lang/Object/<init>()V
    return
.end method

.method public static p(I)V
    .limit stack 100
    .limit locals 100

    getstatic java/lang/System/out Ljava/io/PrintStream;
    iload 0
    invokevirtual java/io/PrintStream/println(I)V

    return
.end method

.method public static main([Ljava/lang/String;)V
    .limit stack 100
    .limit locals 100

    ldc 10
    putstatic test27/x I
    ldc 20
    invokestatic test27/p(I)V
    getstatic java/lang/System/out Ljava/io/PrintStream;
    getstatic test27/x I
    invokevirtual java/io/PrintStream/println(I)V

    return
.end method
