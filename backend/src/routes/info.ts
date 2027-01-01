import { hostname } from 'node:os';
import { Router } from 'express';
import type { Config } from '../config.js';
import type { TaskRepository } from '../repositories/TaskRepository.js';

export function infoRoutes(config: Config, repo: TaskRepository): Router {
  const router = Router();

  router.get('/api/info', (_req, res) => {
    res.json({
      app: 'taskflow',
      version: config.appVersion,
      environment: config.appEnv,
      storage: repo.storage,
      // In a container this is the container or pod name.
      hostname: hostname(),
    });
  });

  return router;
}
