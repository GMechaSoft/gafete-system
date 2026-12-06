import { ValidationPipe } from '@nestjs/common';
import { RequestValidationError } from '../errors/request-validation-error.js';

/**
 * Global edge validation (ADR-006): unknown properties are rejected, payloads are
 * transformed into their DTO classes, and every failure is reported at once as a
 * `RequestValidationError` (400 problem+json), without echoing rejected values.
 */
export function createValidationPipe(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    forbidUnknownValues: true,
    transform: true,
    validationError: { target: false, value: false },
    exceptionFactory: (errors) => RequestValidationError.fromClassValidator(errors),
  });
}
