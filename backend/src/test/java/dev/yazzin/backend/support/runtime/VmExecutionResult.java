package dev.yazzin.backend.support.runtime;

import java.util.List;

/** Contains the returned function value and RAM values in the test's requested address order. */
public record VmExecutionResult(int returnValue, List<Integer> observedRamValues) {}
