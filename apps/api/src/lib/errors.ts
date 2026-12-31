import type { ApiErrorBody, ApiErrorCode } from '@applyflow/shared';

/** An expected failure whose message is safe to show to the user. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ApiErrorCode,
    message: string,
    readonly fields?: Record<string, string>,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  toBody(): ApiErrorBody {
    return {
      error: {
        code: this.code,
        message: this.message,
        ...(this.fields && { fields: this.fields }),
      },
    };
  }
}

export const notFound = (thing: string) =>
  new ApiError(404, 'NOT_FOUND', `${thing} was not found. It may have been deleted.`);

export const invalidFields = (fields: Record<string, string>) =>
  new ApiError(400, 'VALIDATION_ERROR', 'Some fields need your attention.', fields);
