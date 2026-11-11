.class public test31
.super java/lang/Object

.field public static x D
.field public static y D

.method public <init>()V
    aload_0
    invokespecial java/lang/Object/<init>()V
    return
.end method

.method public static main([Ljava/lang/String;)V
    .limit stack 100
    .limit locals 100

    ldc2_w 2.5
    putstatic test31/x D
    ldc2_w 4.0
    putstatic test31/y D
    getstatic java/lang/System/out Ljava/io/PrintStream;
    getstatic test31/x D
    getstatic test31/y D
    dmul
    invokevirtual java/io/PrintStream/println(D)V

    return
.end method
