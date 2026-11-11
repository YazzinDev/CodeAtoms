.class public test25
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

    ldc 5
    putstatic test25/x I
    getstatic java/lang/System/out Ljava/io/PrintStream;
    getstatic test25/x I
    ineg
    invokevirtual java/io/PrintStream/println(I)V
    getstatic java/lang/System/out Ljava/io/PrintStream;
    getstatic test25/x I
    ineg
    ineg
    invokevirtual java/io/PrintStream/println(I)V

    return
.end method
