.class public streq
.super java/lang/Object

.field public static s Ljava/lang/String;

.method public <init>()V
    aload_0
    invokespecial java/lang/Object/<init>()V
    return
.end method

.method public static main([Ljava/lang/String;)V
    .limit stack 100
    .limit locals 100

    ldc "Hello"
    putstatic streq/s Ljava/lang/String;
    getstatic streq/s Ljava/lang/String;
    ldc "Hello"
    invokevirtual java/lang/String/equals(Ljava/lang/Object;)Z
    ifne L0
    iconst_0
    goto L1
    L0:
    iconst_1
    L1:
    ifeq L2
    getstatic java/lang/System/out Ljava/io/PrintStream;
    ldc "Equal"
    invokevirtual java/io/PrintStream/println(Ljava/lang/String;)V
    goto L3
    L2:
    getstatic java/lang/System/out Ljava/io/PrintStream;
    ldc "Not Equal"
    invokevirtual java/io/PrintStream/println(Ljava/lang/String;)V
    L3:

    return
.end method