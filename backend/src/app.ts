import express, { type Express } from 'express';
import helmet from 'helmet';
import { type Config, loadConfig } from './config.js';
import { errorHandler, notFoundHandler } from './errors.js';
import { createLogger, createRequestLogger, type Logger } from './logger.js';
import { createMetrics } from './metrics.js';
import type { TaskRepository } from './repositories/TaskRepository.js';
import { healthRoutes } from './routes/health.js';
import { infoRoutes } from './routes/info.js';
import { metricsRoutes } from './routes/metrics.js';
import { taskRoutes } from './routes/tasks.js';

/** Builds the Express app without opening a port, so tests can use it directly. */
export function createApp(
  repo: TaskRepository,
  config: Config = loadConfig(),
  logger: Logger = createLogger(config.logLevel),
): Express {
  const app = express();
  const metrics = createMetrics();

  app.use(createRequestLogger(logger));
  app.use(metrics.middleware);
  app.use(helmet());

  app.use(healthRoutes(repo));
  app.use(metricsRoutes(metrics.registry));
  app.use(infoRoutes(config, repo));
  app.use(taskRoutes(repo));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
