.class public test45
.super java/lang/Object

.field public static i I

.method public <init>()V
    aload_0
    invokespecial java/lang/Object/<init>()V
    return
.end method

.method public static main([Ljava/lang/String;)V
    .limit stack 100
    .limit locals 100

    ldc 0
    putstatic test45/i I
    L2:
    getstatic test45/i I
    ldc 1000
    if_icmplt L0
    iconst_0
    goto L1
    L0:
    iconst_1
    L1:
    ifeq L3
    getstatic test45/i I
    ldc 1
    iadd
    putstatic test45/i I
    goto L2
    L3:
    getstatic java/lang/System/out Ljava/io/PrintStream;
    getstatic test45/i I
    invokevirtual java/io/PrintStream/println(I)V

    return
.end method