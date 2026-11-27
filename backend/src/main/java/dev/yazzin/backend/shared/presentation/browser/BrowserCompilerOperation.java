package dev.yazzin.backend.shared.presentation.browser;

import java.util.function.Function;
import org.springframework.http.ResponseEntity;

/** Binds a worker operation name to its request type and controller method. */
public record BrowserCompilerOperation<T>(
        String name, Class<T> requestType, Function<T, ResponseEntity<?>> controller) {}
