.class public dblcmp
.super java/lang/Object

.method public <init>()V
    aload_0
    invokespecial java/lang/Object/<init>()V
    return
.end method

.method public static main([Ljava/lang/String;)V
    .limit stack 100
    .limit locals 100

    ldc2_w 1.5
    ldc2_w 1.0
    dcmpg
    ifgt L0
    iconst_0
    goto L1
    L0:
    iconst_1
    L1:
    ifeq L2
    getstatic java/lang/System/out Ljava/io/PrintStream;
    ldc "Greater"
    invokevirtual java/io/PrintStream/println(Ljava/lang/String;)V
    goto L3
    L2:
    getstatic java/lang/System/out Ljava/io/PrintStream;
    ldc "Smaller"
    invokevirtual java/io/PrintStream/println(Ljava/lang/String;)V
    L3:

    return
.end method