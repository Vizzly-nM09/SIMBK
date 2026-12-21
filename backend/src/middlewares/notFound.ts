import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../utils/appError.js';

export function notFound(_req: Request, _res: Response, next: NextFunction): void {
  next(new AppError('Route not found', 404, 'ROUTE_NOT_FOUND'));
}
