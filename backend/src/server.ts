import type { Server } from 'node:http';
import { app } from './app.js';
import { sequelize } from './config/database.js';
import { env } from './config/env.js';

let server: Server | undefined;
let isShuttingDown = false;

async function closeDatabaseSafely(): Promise<void> {
  try {
    await sequelize.close();
  } catch (closeError) {
    console.error('Failed to close database connection:', closeError);
  }
}

async function shutdown(signal: NodeJS.Signals): Promise<void> {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;

  console.log(`\nReceived ${signal}. Starting graceful shutdown...`);

  const forceExitTimer = setTimeout(() => {
    console.error('Graceful shutdown timed out after 10s. Forcing exit.');
    process.exit(1);
  }, 10_000);
  forceExitTimer.unref();

  try {
    if (server) {
      await new Promise<void>((resolve, reject) => {
        server!.close((err) => {
          if (err) {
            reject(err);
            return;
          }
          resolve();
        });
      });
      console.log('HTTP server closed.');
    }

    await sequelize.close();
    console.log('Database connection closed.');

    clearTimeout(forceExitTimer);
    process.exit(0);
  } catch (error) {
    console.error('Error during graceful shutdown:', error);
    clearTimeout(forceExitTimer);
    process.exit(1);
  }
}

async function startServer(): Promise<void> {
  try {
    await sequelize.authenticate();
    console.log('PostgreSQL connection established successfully.');

    server = app.listen(env.PORT, env.HOST, () => {
      console.log(
        `SIMBK Backend running on http://${env.HOST}:${env.PORT} (${env.NODE_ENV})`,
      );
    });

    server.on('error', (error: NodeJS.ErrnoException) => {
      if (error.code === 'EADDRINUSE') {
        console.error(`Port ${env.PORT} on ${env.HOST} is already in use.`);
      } else {
        console.error('HTTP server error:', error);
      }
      void closeDatabaseSafely().finally(() => {
        process.exit(1);
      });
    });

    process.on('SIGINT', () => {
      void shutdown('SIGINT');
    });
    process.on('SIGTERM', () => {
      void shutdown('SIGTERM');
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    await closeDatabaseSafely();
    process.exit(1);
  }
}

void startServer();
