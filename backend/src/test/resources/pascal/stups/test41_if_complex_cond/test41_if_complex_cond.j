.class public test41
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

    ldc 5
    putstatic test41/i I
    getstatic test41/i I
    ldc 0
    if_icmpgt L0
    iconst_0
    goto L1
    L0:
    iconst_1
    L1:
    getstatic test41/i I
    ldc 10
    if_icmplt L2
    iconst_0
    goto L3
    L2:
    iconst_1
    L3:
    iand
    ifeq L4
    getstatic java/lang/System/out Ljava/io/PrintStream;
    ldc "ok"
    invokevirtual java/io/PrintStream/println(Ljava/lang/String;)V
    goto L5
    L4:
    getstatic java/lang/System/out Ljava/io/PrintStream;
    ldc "fail"
    invokevirtual java/io/PrintStream/println(Ljava/lang/String;)V
    L5:

    return
.end method