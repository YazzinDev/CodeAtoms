.class public loop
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
    putstatic loop/i I
    L2:
    getstatic loop/i I
    ldc 3
    if_icmplt L0
    iconst_0
    goto L1
    L0:
    iconst_1
    L1:
    ifeq L3
    getstatic java/lang/System/out Ljava/io/PrintStream;
    ldc "Loop"
    invokevirtual java/io/PrintStream/println(Ljava/lang/String;)V
    getstatic loop/i I
    ldc 1
    iadd
    putstatic loop/i I
    goto L2
    L3:

    return
.end method