package dev.yazzin.backend.shared.presentation.error;

import dev.yazzin.backend.shared.presentation.response.CompilationErrorResponse;
import java.util.Locale;
import org.jspecify.annotations.NonNull;
import org.jspecify.annotations.Nullable;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.i18n.LocaleContext;
import org.springframework.context.i18n.LocaleContextHolder;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Component;
import org.springframework.validation.BeanPropertyBindingResult;
import org.springframework.validation.BindingResult;
import org.springframework.validation.Validator;

/** Validates worker requests and maps field errors to an English compiler response. */
@Component
public final class CompilationRequestValidation {
    private final Validator validator;
    private final CompilationErrorResponseMapper compilationErrorResponseMapper;

    /** Uses Spring's default validator and the shared compiler error mapper. */
    public CompilationRequestValidation(
            @Qualifier("defaultValidator") Validator validator,
            CompilationErrorResponseMapper compilationErrorResponseMapper) {
        this.validator = validator;
        this.compilationErrorResponseMapper = compilationErrorResponseMapper;
    }

    /** Returns a bad request response for validation errors or null for a valid request. */
    public @Nullable ResponseEntity<@NonNull CompilationErrorResponse> validate(Object request) {
        BindingResult bindingResult = new BeanPropertyBindingResult(request, "compilerRequest");
        LocaleContext previousLocaleContext = LocaleContextHolder.getLocaleContext();
        LocaleContextHolder.setLocale(Locale.ENGLISH);
        try {
            validator.validate(request, bindingResult);
        } finally {
            LocaleContextHolder.setLocaleContext(previousLocaleContext);
        }
        return bindingResult.hasErrors() ? compilationErrorResponseMapper.invalidFields(bindingResult) : null;
    }
}
