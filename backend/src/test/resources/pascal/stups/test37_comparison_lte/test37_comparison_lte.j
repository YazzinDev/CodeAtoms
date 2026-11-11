.class public test37
.super java/lang/Object

.method public <init>()V
    aload_0
    invokespecial java/lang/Object/<init>()V
    return
.end method

.method public static main([Ljava/lang/String;)V
    .limit stack 100
    .limit locals 100

    ldc 5
    ldc 5
    if_icmple L0
    iconst_0
    goto L1
    L0:
    iconst_1
    L1:
    ifeq L2
    getstatic java/lang/System/out Ljava/io/PrintStream;
    ldc "ok"
    invokevirtual java/io/PrintStream/println(Ljava/lang/String;)V
    goto L3
    L2:
    getstatic java/lang/System/out Ljava/io/PrintStream;
    ldc "fail"
    invokevirtual java/io/PrintStream/println(Ljava/lang/String;)V
    L3:

    return
.end method
