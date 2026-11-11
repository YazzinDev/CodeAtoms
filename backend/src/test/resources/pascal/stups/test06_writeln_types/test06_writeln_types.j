.class public writetypes
.super java/lang/Object

.field public static i I
.field public static d D
.field public static b Z
.field public static s Ljava/lang/String;

.method public <init>()V
    aload_0
    invokespecial java/lang/Object/<init>()V
    return
.end method

.method public static main([Ljava/lang/String;)V
    .limit stack 100
    .limit locals 100

    ldc 42
    putstatic writetypes/i I
    ldc2_w 3.14
    putstatic writetypes/d D
    ldc 1
    putstatic writetypes/b Z
    ldc "TestString"
    putstatic writetypes/s Ljava/lang/String;
    getstatic java/lang/System/out Ljava/io/PrintStream;
    getstatic writetypes/i I
    invokevirtual java/io/PrintStream/println(I)V
    getstatic java/lang/System/out Ljava/io/PrintStream;
    getstatic writetypes/d D
    invokevirtual java/io/PrintStream/println(D)V
    getstatic java/lang/System/out Ljava/io/PrintStream;
    getstatic writetypes/b Z
    invokevirtual java/io/PrintStream/println(Z)V
    getstatic java/lang/System/out Ljava/io/PrintStream;
    getstatic writetypes/s Ljava/lang/String;
    invokevirtual java/io/PrintStream/println(Ljava/lang/String;)V
    getstatic java/lang/System/out Ljava/io/PrintStream;
    ldc 100
    invokevirtual java/io/PrintStream/println(I)V
    getstatic java/lang/System/out Ljava/io/PrintStream;
    ldc2_w 1.5
    invokevirtual java/io/PrintStream/println(D)V
    getstatic java/lang/System/out Ljava/io/PrintStream;
    ldc 0
    invokevirtual java/io/PrintStream/println(Z)V
    getstatic java/lang/System/out Ljava/io/PrintStream;
    ldc "Direct Literal"
    invokevirtual java/io/PrintStream/println(Ljava/lang/String;)V

    return
.end method