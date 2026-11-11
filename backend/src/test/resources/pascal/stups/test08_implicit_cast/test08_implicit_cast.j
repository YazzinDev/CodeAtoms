.class public implcast
.super java/lang/Object

.field public static d D

.method public <init>()V
    aload_0
    invokespecial java/lang/Object/<init>()V
    return
.end method

.method public static main([Ljava/lang/String;)V
    .limit stack 100
    .limit locals 100

    ldc 42
    i2d
    putstatic implcast/d D
    getstatic java/lang/System/out Ljava/io/PrintStream;
    getstatic implcast/d D
    invokevirtual java/io/PrintStream/println(D)V

    return
.end method