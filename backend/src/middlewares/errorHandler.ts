import type { NextFunction, Request, Response } from 'express';
import {
  BaseError,
  ConnectionError,
  DatabaseError,
  ForeignKeyConstraintError,
  UniqueConstraintError,
  ValidationError,
} from 'sequelize';
import { ZodError } from 'zod';
import { sendError } from '../utils/apiResponse.js';
import { AppError, type ErrorDetail } from '../utils/appError.js';

function isMalformedJsonError(err: unknown): err is SyntaxError & { status: number } {
  return (
    err instanceof SyntaxError &&
    'status' in err &&
    (err as { status?: unknown }).status === 400
  );
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof AppError) {
    if (err.statusCode >= 500) {
      console.error('[AppError]', err);
    }
    sendError(res, {
      statusCode: err.statusCode,
      code: err.code,
      message: err.message,
      details: err.details,
    });
    return;
  }

  if (err instanceof ZodError) {
    const details: ErrorDetail[] = err.issues.map((issue) => ({
      field: issue.path.length > 0 ? issue.path.map(String).join('.') : undefined,
      message: issue.message,
    }));

    sendError(res, {
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      message: 'Input tidak valid',
      details,
    });
    return;
  }

  if (isMalformedJsonError(err)) {
    sendError(res, {
      statusCode: 400,
      code: 'INVALID_JSON',
      message: 'Format JSON pada request body tidak valid',
    });
    return;
  }

  if (err instanceof UniqueConstraintError) {
    const details: ErrorDetail[] = err.errors.map((item) => ({
      field: item.path ?? undefined,
      message: item.message,
    }));

    sendError(res, {
      statusCode: 409,
      code: 'DUPLICATE_ENTRY',
      message: 'Data sudah terdaftar dan melanggar aturan keunikan',
      details,
    });
    return;
  }

  if (err instanceof ValidationError) {
    const details: ErrorDetail[] = err.errors.map((item) => ({
      field: item.path ?? undefined,
      message: item.message,
    }));

    sendError(res, {
      statusCode: 422,
      code: 'DATABASE_VALIDATION_ERROR',
      message: 'Validasi data pada database gagal',
      details,
    });
    return;
  }

  if (err instanceof ForeignKeyConstraintError) {
    sendError(res, {
      statusCode: 409,
      code: 'FOREIGN_KEY_CONSTRAINT_ERROR',
      message: 'Relasi data tidak valid atau sedang digunakan oleh data lain',
    });
    return;
  }

  if (err instanceof ConnectionError) {
    console.error('[DatabaseConnectionError]', err);
    sendError(res, {
      statusCode: 503,
      code: 'DATABASE_UNAVAILABLE',
      message: 'Layanan database sedang tidak tersedia',
    });
    return;
  }

  if (err instanceof DatabaseError || err instanceof BaseError) {
    console.error('[SequelizeError]', err);
    sendError(res, {
      statusCode: 500,
      code: 'DATABASE_ERROR',
      message: 'Terjadi kesalahan pada database',
    });
    return;
  }

  console.error('[UnhandledError]', err);
  sendError(res, {
    statusCode: 500,
    code: 'INTERNAL_SERVER_ERROR',
    message: 'Terjadi kesalahan internal pada server',
  });
}
