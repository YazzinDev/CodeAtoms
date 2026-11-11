.class public multivar
.super java/lang/Object

.field public static a I
.field public static b I

.method public <init>()V
    aload_0
    invokespecial java/lang/Object/<init>()V
    return
.end method

.method public static main([Ljava/lang/String;)V
    .limit stack 100
    .limit locals 100

    ldc 10
    putstatic multivar/a I
    ldc 20
    putstatic multivar/b I
    getstatic java/lang/System/out Ljava/io/PrintStream;
    getstatic multivar/a I
    invokevirtual java/io/PrintStream/println(I)V
    getstatic java/lang/System/out Ljava/io/PrintStream;
    getstatic multivar/b I
    invokevirtual java/io/PrintStream/println(I)V

    return
.end method