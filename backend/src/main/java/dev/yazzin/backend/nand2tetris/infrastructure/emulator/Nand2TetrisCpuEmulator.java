package dev.yazzin.backend.nand2tetris.infrastructure.emulator;

import Hack.CPUEmulator.CPUEmulator;
import Hack.Controller.CommandException;
import Hack.Controller.HackController;
import Hack.Controller.ProgramException;
import Hack.Controller.VariableException;
import dev.yazzin.backend.nand2tetris.application.exception.CpuEmulatorExecutionException;
import dev.yazzin.backend.nand2tetris.application.port.CpuEmulator;
import dev.yazzin.backend.nand2tetris.domain.model.binary.BinaryInstruction;
import dev.yazzin.backend.nand2tetris.domain.model.mapping.CompiledMappingTestSuite;
import dev.yazzin.backend.nand2tetris.domain.model.mapping.CpuExecutionResult;
import dev.yazzin.backend.nand2tetris.domain.model.mapping.CpuExecutionResult.StopReason;
import dev.yazzin.backend.nand2tetris.domain.model.mapping.MappingTestCase;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Runs the generated Hack machine words on the official CPU with fresh machine state for each mapping case. */
public final class Nand2TetrisCpuEmulator implements CpuEmulator {
    private static final int CYCLE_LIMIT = 10_000;

    /** Runs isolated CPU cases in scenario order and ends at the first failed case. */
    @Override
    public List<CpuExecutionResult> execute(List<CompiledMappingTestSuite> suites) {
        List<CpuExecutionResult> results = new ArrayList<>();
        try {
            for (CompiledMappingTestSuite suite : suites) {
                if (!executeSuite(suite, results)) {
                    break;
                }
            }
            return List.copyOf(results);
        } catch (VariableException | CommandException | InterruptedException error) {
            throw new CpuEmulatorExecutionException("The CPU could not execute the mapping.", error);
        }
    }

    /** Loads fresh registers and memory for each case and retains only the executed results. */
    private boolean executeSuite(CompiledMappingTestSuite suite, List<CpuExecutionResult> results)
            throws VariableException, CommandException, InterruptedException {
        for (MappingTestCase testCase : suite.cases()) {
            checkInterrupted();
            CPUEmulator cpu = prepareCpu(suite, testCase, results.size());
            CpuExecutionResult result = runCpu(cpu, suite, testCase);
            results.add(result);
            if (result.stopReason() != StopReason.COMPLETED
                    || !result.ramValues()
                            .entrySet()
                            .containsAll(testCase.expectedRamValues().entrySet())) {
                return false;
            }
        }
        return true;
    }

    /** Loads ROM and initializes RAM, PC and distinct register values for the case. */
    private CPUEmulator prepareCpu(CompiledMappingTestSuite suite, MappingTestCase testCase, int caseIndex)
            throws VariableException {
        CPUEmulator cpu = new CPUEmulator();
        cpu.setAnimationMode(HackController.NO_DISPLAY_CHANGES);
        List<BinaryInstruction> words = suite.program().instructions();
        for (int address = 0; address < words.size(); address++) {
            short word = (short) words.get(address).value();
            cpu.setValue("ROM[" + address + "]", Short.toString(word));
        }
        for (Map.Entry<Integer, Integer> cell : testCase.initialRamValues().entrySet()) {
            cpu.setValue("RAM[" + cell.getKey() + "]", cell.getValue().toString());
        }
        cpu.setValue("A", Integer.toString(17 + caseIndex));
        cpu.setValue("D", Integer.toString(-23 - caseIndex));
        cpu.setValue("PC", Integer.toString(suite.entryProgramCounter()));
        return cpu;
    }

    /** Observes the stopping PC, cycle count and RAM values used by the shared validation service. */
    private CpuExecutionResult runCpu(CPUEmulator cpu, CompiledMappingTestSuite suite, MappingTestCase testCase)
            throws CommandException, VariableException, InterruptedException {
        int exitPc = suite.program().instructions().size() - 1;
        int pc = suite.entryProgramCounter();
        int cycles = 0;
        String[] tick = {"ticktock"};
        while (pc >= suite.entryProgramCounter() && pc < exitPc && cycles < CYCLE_LIMIT) {
            checkInterrupted();
            try {
                cpu.doCommand(tick);
            } catch (ProgramException error) {
                return new CpuExecutionResult(
                        StopReason.PROGRAM_ERROR, Integer.parseInt(cpu.getValue("PC")), cycles, Map.of());
            }
            cycles++;
            pc = Integer.parseInt(cpu.getValue("PC"));
        }
        if (pc != exitPc) {
            StopReason reason = pc >= suite.entryProgramCounter() && pc < exitPc
                    ? StopReason.CYCLE_LIMIT_EXCEEDED
                    : StopReason.INVALID_PC;
            return new CpuExecutionResult(reason, pc, cycles, Map.of());
        }
        return new CpuExecutionResult(StopReason.COMPLETED, pc, cycles, readRam(cpu, testCase));
    }

    /** Reads the reported cells in address order through the first unexpected value. */
    private Map<Integer, Integer> readRam(CPUEmulator cpu, MappingTestCase testCase) throws VariableException {
        Map<Integer, Integer> ram = new LinkedHashMap<>();
        for (int address :
                testCase.initialRamValues().keySet().stream().sorted().toList()) {
            int actual = Integer.parseInt(cpu.getValue("RAM[" + address + "]"));
            ram.put(address, actual);
            Integer expected = testCase.expectedRamValues().get(address);
            if (expected != null && actual != expected) {
                break;
            }
        }
        return ram;
    }

    /** Stops a cancelled request while preserving the caller's interrupt flag. */
    private void checkInterrupted() throws InterruptedException {
        if (Thread.currentThread().isInterrupted()) {
            throw new InterruptedException("CPU validation interrupted.");
        }
    }
}
