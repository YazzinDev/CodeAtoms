.class public test21
.super java/lang/Object

.method public <init>()V
    aload_0
    invokespecial java/lang/Object/<init>()V
    return
.end method

.method public static fact(I)I
    .limit stack 100
    .limit locals 100

    iload 0
    ldc 1
    if_icmple L0
    iconst_0
    goto L1
    L0:
    iconst_1
    L1:
    ifeq L2
    ldc 1
    istore 1
    goto L3
    L2:
    iload 0
    iload 0
    ldc 1
    isub
    invokestatic test21/fact(I)I
    imul
    istore 1
    L3:
    iload 1
    ireturn
.end method

.method public static main([Ljava/lang/String;)V
    .limit stack 100
    .limit locals 100

    getstatic java/lang/System/out Ljava/io/PrintStream;
    ldc 5
    invokestatic test21/fact(I)I
    invokevirtual java/io/PrintStream/println(I)V

    return
.end method
