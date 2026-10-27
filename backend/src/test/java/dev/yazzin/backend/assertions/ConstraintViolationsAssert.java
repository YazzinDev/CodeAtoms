package dev.yazzin.backend.assertions;

import static org.assertj.core.api.Assertions.assertThat;

import jakarta.validation.ConstraintViolation;
import java.util.List;
import java.util.Set;
import org.assertj.core.api.AbstractAssert;

/** Assertions for Jakarta Validation results, using property paths and constraint types. */
public final class ConstraintViolationsAssert
        extends AbstractAssert<ConstraintViolationsAssert, Set<? extends ConstraintViolation<?>>> {

    private ConstraintViolationsAssert(Set<? extends ConstraintViolation<?>> violations) {
        super(violations, ConstraintViolationsAssert.class);
    }

    /**
     * Starts assertions on violations returned by Jakarta Validation.
     *
     * @param violations the validation result for a DTO or its nested content
     * @return assertions for those violations
     */
    public static ConstraintViolationsAssert assertThatViolations(Set<? extends ConstraintViolation<?>> violations) {
        return new ConstraintViolationsAssert(violations);
    }

    /**
     * Checks that Jakarta Validation accepted the complete DTO graph.
     *
     * @return this assertion for chaining
     */
    public ConstraintViolationsAssert hasNoViolations() {
        isNotNull();
        assertThat(actual).as("DTO contract violations").isEmpty();
        return this;
    }

    /**
     * Checks the exact violated property paths and constraint annotations, in any order. Validation
     * message wording is ignored so locale changes do not break the test.
     *
     * @param expectedFailures the expected nested paths and annotation types
     * @return this assertion for chaining
     */
    public ConstraintViolationsAssert hasExactlyFailures(ValidationFailure... expectedFailures) {
        isNotNull();
        List<ValidationFailure> failures = actual.stream()
                .map(violation -> new ValidationFailure(
                        violation.getPropertyPath().toString(),
                        violation.getConstraintDescriptor().getAnnotation().annotationType()))
                .toList();
        assertThat(failures)
                .as("nested property paths and violated constraints")
                .containsExactlyInAnyOrder(expectedFailures);
        return this;
    }
}
