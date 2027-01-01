import express, { Router } from 'express';
import { HttpError } from '../errors.js';
import type { TaskRepository } from '../repositories/TaskRepository.js';
import { createTaskSchema, listQuerySchema, taskIdSchema, updateTaskSchema } from '../schemas.js';

// Handlers simply throw: Express 5 forwards errors from async handlers to errorHandler.
// Routes use full paths so the metrics middleware can read them from req.route.
export function taskRoutes(repo: TaskRepository): Router {
  const router = Router();
  const jsonBody = express.json({ limit: '10kb' });

  router.get('/api/tasks', async (req, res) => {
    const { done } = listQuerySchema.parse(req.query);
    res.json(await repo.list({ done }));
  });

  router.post('/api/tasks', jsonBody, async (req, res) => {
    const task = await repo.create(createTaskSchema.parse(req.body));
    res.status(201).location(`/api/tasks/${task.id}`).json(task);
  });

  router.get('/api/tasks/:id', async (req, res) => {
    const { id } = taskIdSchema.parse(req.params);
    const task = await repo.get(id);
    if (!task) throw new HttpError(404, 'Task not found');
    res.json(task);
  });

  router.patch('/api/tasks/:id', jsonBody, async (req, res) => {
    const { id } = taskIdSchema.parse(req.params);
    const task = await repo.update(id, updateTaskSchema.parse(req.body));
    if (!task) throw new HttpError(404, 'Task not found');
    res.json(task);
  });

  router.delete('/api/tasks/:id', async (req, res) => {
    const { id } = taskIdSchema.parse(req.params);
    if (!(await repo.delete(id))) throw new HttpError(404, 'Task not found');
    res.status(204).end();
  });

  return router;
}
