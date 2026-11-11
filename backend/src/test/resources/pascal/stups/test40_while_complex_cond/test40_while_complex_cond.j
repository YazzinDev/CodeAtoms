.class public test40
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
    putstatic test40/i I
    L4:
    getstatic test40/i I
    ldc 10
    if_icmplt L0
    iconst_0
    goto L1
    L0:
    iconst_1
    L1:
    getstatic test40/i I
    ldc 5
    if_icmpne L2
    iconst_0
    goto L3
    L2:
    iconst_1
    L3:
    iand
    ifeq L5
    getstatic java/lang/System/out Ljava/io/PrintStream;
    getstatic test40/i I
    invokevirtual java/io/PrintStream/println(I)V
    getstatic test40/i I
    ldc 1
    iadd
    putstatic test40/i I
    goto L4
    L5:

    return
.end method