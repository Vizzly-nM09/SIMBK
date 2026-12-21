import type { Response } from 'express';
import type { ErrorDetail } from './appError.js';

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export type ResponseMeta = PaginationMeta | Record<string, unknown>;

export interface ApiSuccessBody<T> {
  success: true;
  message: string;
  data: T;
  meta?: ResponseMeta;
}

export interface ApiErrorBody {
  success: false;
  error: {
    code: string;
    message: string;
    details?: ErrorDetail[];
  };
}

export interface SendSuccessOptions<T> {
  statusCode?: number;
  message: string;
  data: T;
  meta?: ResponseMeta;
}

export interface SendErrorOptions {
  statusCode: number;
  code: string;
  message: string;
  details?: ErrorDetail[];
}

export function sendSuccess<T>(
  res: Response,
  { statusCode = 200, message, data, meta }: SendSuccessOptions<T>,
): Response<ApiSuccessBody<T>> {
  const body: ApiSuccessBody<T> = {
    success: true,
    message,
    data,
    ...(meta !== undefined ? { meta } : {}),
  };

  return res.status(statusCode).json(body);
}

export function sendError(
  res: Response,
  { statusCode, code, message, details }: SendErrorOptions,
): Response<ApiErrorBody> {
  const body: ApiErrorBody = {
    success: false,
    error: {
      code,
      message,
      ...(details && details.length > 0 ? { details } : {}),
    },
  };

  return res.status(statusCode).json(body);
}
