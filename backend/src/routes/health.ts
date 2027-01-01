import { Router } from 'express';
import type { TaskRepository } from '../repositories/TaskRepository.js';

export function healthRoutes(repo: TaskRepository): Router {
  const router = Router();

  // Liveness: is the process up? Never touches the database, so a database
  // outage does not make the orchestrator restart healthy containers.
  router.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  // Readiness: can we serve traffic right now?
  router.get('/ready', async (req, res) => {
    try {
      await repo.checkReady();
      res.json({ status: 'ready', storage: repo.storage });
    } catch (err) {
      req.log.warn({ err }, 'Readiness check failed');
      res.status(503).json({ status: 'not ready', storage: repo.storage });
    }
  });

  return router;
}
