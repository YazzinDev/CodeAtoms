.class public test18
.super java/lang/Object

.field public static a Z

.method public <init>()V
    aload_0
    invokespecial java/lang/Object/<init>()V
    return
.end method

.method public static main([Ljava/lang/String;)V
    .limit stack 100
    .limit locals 100

    ldc 0
    putstatic test18/a Z
    getstatic test18/a Z
    iconst_1
    ixor
    ifeq L0
    getstatic java/lang/System/out Ljava/io/PrintStream;
    ldc "ok"
    invokevirtual java/io/PrintStream/println(Ljava/lang/String;)V
    goto L1
    L0:
    getstatic java/lang/System/out Ljava/io/PrintStream;
    ldc "fail"
    invokevirtual java/io/PrintStream/println(Ljava/lang/String;)V
    L1:

    return
.end method