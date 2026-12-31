import type { ErrorRequestHandler, RequestHandler } from 'express';
import { Prisma } from '../generated/prisma/client';
import { ApiError, notFound } from '../lib/errors';

export const unknownRoute: RequestHandler = (req) => {
  throw new ApiError(404, 'NOT_FOUND', `No API route matches ${req.method} ${req.path}.`);
};

function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;

  // The row vanished between a check and a write, for example in another tab.
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
    return notFound('This item');
  }

  // Thrown by express.json().
  const type = error instanceof Error && 'type' in error ? error.type : undefined;
  if (type === 'entity.parse.failed') {
    return new ApiError(400, 'VALIDATION_ERROR', 'The request body is not valid JSON.');
  }
  if (type === 'entity.too.large') {
    return new ApiError(413, 'PAYLOAD_TOO_LARGE', 'That is too much text to save at once.');
  }

  return new ApiError(500, 'INTERNAL_ERROR', 'Something went wrong on our side. Try again.');
}

export const errorHandler: ErrorRequestHandler = (error: unknown, req, res, next) => {
  if (res.headersSent) return next(error);
  const apiError = toApiError(error);
  if (apiError.status >= 500) console.error(`${req.method} ${req.path} failed`, error);
  res.status(apiError.status).json(apiError.toBody());
};
