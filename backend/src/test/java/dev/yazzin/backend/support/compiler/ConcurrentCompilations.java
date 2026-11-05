package dev.yazzin.backend.support.compiler;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

/** Starts compiler test calls together and joins every worker before returning their ordered results. */
public final class ConcurrentCompilations {
    private ConcurrentCompilations() {}

    /** Repeats one compilation against the same caller-owned inputs. Each call receives its own worker. */
    public static <T> List<T> repeat(int count, Callable<T> compilation) throws Exception {
        return run(Collections.nCopies(count, compilation));
    }

    /** Runs the supplied calls behind one start barrier and closes all workers even when a call fails. */
    public static <T> List<T> run(List<Callable<T>> compilations) throws Exception {
        CyclicBarrier ready = new CyclicBarrier(compilations.size());
        try (ExecutorService workers = Executors.newFixedThreadPool(compilations.size())) {
            List<Callable<T>> synchronizedCalls = compilations.stream()
                    .<Callable<T>>map(compilation -> () -> {
                        ready.await();
                        return compilation.call();
                    })
                    .toList();
            List<Future<T>> completed = workers.invokeAll(synchronizedCalls);
            List<T> results = new ArrayList<>();
            for (Future<T> compilation : completed) {
                results.add(compilation.get());
            }
            return List.copyOf(results);
        }
    }
}
