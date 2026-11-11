.class public test32
.super java/lang/Object

.field public static i I
.field public static d D

.method public <init>()V
    aload_0
    invokespecial java/lang/Object/<init>()V
    return
.end method

.method public static main([Ljava/lang/String;)V
    .limit stack 100
    .limit locals 100

    ldc 5
    putstatic test32/i I
    ldc2_w 2.5
    putstatic test32/d D
    getstatic java/lang/System/out Ljava/io/PrintStream;
    getstatic test32/i I
    i2d
    getstatic test32/d D
    dadd
    invokevirtual java/io/PrintStream/println(D)V

    return
.end method
