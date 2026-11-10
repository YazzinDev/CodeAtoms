package dev.yazzin.backend.support.vm;

import dev.yazzin.backend.nand2tetris.domain.model.vm.VmArithmeticCommand;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmInstruction.*;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmModule;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmSegment;
import java.util.List;

/** Typed VM inputs for rendering tests, including shared Jack compilation scenarios. */
public final class VmModuleTestFactory {
    private VmModuleTestFactory() {}

    /** Represents the plan's assignment example, including the zero returned by a void function. */
    public static VmModule referenceModule() {
        return new VmModule(
                "Main",
                List.of(
                        new Function("Main.main", 1),
                        new Push(VmSegment.CONSTANT, 2),
                        new Push(VmSegment.CONSTANT, 3),
                        new Arithmetic(VmArithmeticCommand.ADD),
                        new Pop(VmSegment.LOCAL, 0),
                        new Push(VmSegment.CONSTANT, 0),
                        new Return()));
    }

    /** Covers every VM command and segment as syntax examples rather than an executable program. */
    public static VmModule allCommandsModule() {
        return new VmModule(
                "Commands",
                List.of(
                        new Function("Commands.run", 2),
                        new Push(VmSegment.CONSTANT, 32767),
                        new Push(VmSegment.ARGUMENT, 0),
                        new Push(VmSegment.LOCAL, 1),
                        new Push(VmSegment.STATIC, 2),
                        new Push(VmSegment.THIS, 3),
                        new Push(VmSegment.THAT, 4),
                        new Push(VmSegment.POINTER, 1),
                        new Push(VmSegment.TEMP, 7),
                        new Pop(VmSegment.ARGUMENT, 0),
                        new Pop(VmSegment.LOCAL, 1),
                        new Pop(VmSegment.STATIC, 2),
                        new Pop(VmSegment.THIS, 3),
                        new Pop(VmSegment.THAT, 4),
                        new Pop(VmSegment.POINTER, 0),
                        new Pop(VmSegment.TEMP, 7),
                        new Arithmetic(VmArithmeticCommand.ADD),
                        new Arithmetic(VmArithmeticCommand.SUB),
                        new Arithmetic(VmArithmeticCommand.NEG),
                        new Arithmetic(VmArithmeticCommand.EQ),
                        new Arithmetic(VmArithmeticCommand.GT),
                        new Arithmetic(VmArithmeticCommand.LT),
                        new Arithmetic(VmArithmeticCommand.AND),
                        new Arithmetic(VmArithmeticCommand.OR),
                        new Arithmetic(VmArithmeticCommand.NOT),
                        new Label("LOOP:body"),
                        new Goto("LOOP:body"),
                        new IfGoto("LOOP:body"),
                        new Call("Helper.value", 2),
                        new Return()));
    }

    /**
     * Keeps the plan's cross-class call in separate modules with their original instruction order.
     */
    public static List<VmModule> twoClassModules() {
        return List.of(
                new VmModule(
                        "Main", List.of(new Function("Main.compute", 0), new Call("Helper.value", 0), new Return())),
                new VmModule(
                        "Helper",
                        List.of(
                                new Function("Helper.value", 0),
                                new Push(VmSegment.CONSTANT, 2),
                                new Push(VmSegment.CONSTANT, 3),
                                new Arithmetic(VmArithmeticCommand.ADD),
                                new Return())));
    }
}
