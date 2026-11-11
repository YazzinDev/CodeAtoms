.class public test26
.super java/lang/Object

.field public static x I

.method public <init>()V
    aload_0
    invokespecial java/lang/Object/<init>()V
    return
.end method

.method public static p()V
    .limit stack 100
    .limit locals 100

    ldc 20
    istore 0
    getstatic java/lang/System/out Ljava/io/PrintStream;
    iload 0
    invokevirtual java/io/PrintStream/println(I)V

    return
.end method

.method public static main([Ljava/lang/String;)V
    .limit stack 100
    .limit locals 100

    ldc 10
    putstatic test26/x I
    invokestatic test26/p()V
    getstatic java/lang/System/out Ljava/io/PrintStream;
    getstatic test26/x I
    invokevirtual java/io/PrintStream/println(I)V

    return
.end method
