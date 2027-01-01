import type { Task } from '../src/types';

export const makeTask = (overrides: Partial<Task> = {}): Task => ({
  id: '1',
  title: 'Write docs',
  priority: 'high',
  done: false,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  ...overrides,
});

export const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });
