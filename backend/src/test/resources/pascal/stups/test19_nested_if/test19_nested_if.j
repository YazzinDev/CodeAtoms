.class public test19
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

    ldc 10
    putstatic test19/x I
    getstatic test19/x I
    ldc 5
    if_icmpgt L0
    iconst_0
    goto L1
    L0:
    iconst_1
    L1:
    ifeq L6
    getstatic test19/x I
    ldc 20
    if_icmplt L2
    iconst_0
    goto L3
    L2:
    iconst_1
    L3:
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
    goto L7
    L6:
    getstatic java/lang/System/out Ljava/io/PrintStream;
    ldc "fail"
    invokevirtual java/io/PrintStream/println(Ljava/lang/String;)V
    L7:

    return
.end method