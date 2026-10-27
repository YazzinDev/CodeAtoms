package dev.yazzin.backend.assertions;

import java.lang.annotation.Annotation;

/**
 * Identifies one expected validation error without depending on localized messages.
 *
 * @param propertyPath Jakarta's complete path to the invalid property
 * @param constraintType the annotation whose constraint must have failed
 */
public record ValidationFailure(String propertyPath, Class<? extends Annotation> constraintType) {}
