.class public test20
.super java/lang/Object

.field public static i I
.field public static j I

.method public <init>()V
    aload_0
    invokespecial java/lang/Object/<init>()V
    return
.end method

.method public static main([Ljava/lang/String;)V
    .limit stack 100
    .limit locals 100

    ldc 0
    putstatic test20/i I
    L6:
    getstatic test20/i I
    ldc 3
    if_icmplt L0
    iconst_0
    goto L1
    L0:
    iconst_1
    L1:
    ifeq L7
    ldc 0
    putstatic test20/j I
    L4:
    getstatic test20/j I
    ldc 2
    if_icmplt L2
    iconst_0
    goto L3
    L2:
    iconst_1
    L3:
    ifeq L5
    getstatic java/lang/System/out Ljava/io/PrintStream;
    getstatic test20/i I
    getstatic test20/j I
    iadd
    invokevirtual java/io/PrintStream/println(I)V
    getstatic test20/j I
    ldc 1
    iadd
    putstatic test20/j I
    goto L4
    L5:
    getstatic test20/i I
    ldc 1
    iadd
    putstatic test20/i I
    goto L6
    L7:

    return
.end method