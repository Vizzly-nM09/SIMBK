import type { Request, Response } from 'express';
import { sequelize } from '../../config/database.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { AppError } from '../../utils/appError.js';

export async function getHealth(_req: Request, res: Response): Promise<void> {
  try {
    await sequelize.query('SELECT 1');
  } catch (error) {
    console.error('[HealthCheck] Database ping failed:', error);
    throw new AppError(
      'Database connection failed',
      503,
      'DATABASE_UNAVAILABLE',
    );
  }

  sendSuccess(res, {
    statusCode: 200,
    message: 'Server is healthy',
    data: {
      status: 'ok',
      database: 'connected',
    },
  });
}
