import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { InMemoryTaskRepository } from '../src/repositories/InMemoryTaskRepository.js';
import type { Task } from '../src/schemas.js';

const UNKNOWN_ID = '7f2c1d7e-6c0e-4a53-9d0c-0a3d4ab9a111';

let repo: InMemoryTaskRepository;
let app: ReturnType<typeof createApp>;

beforeEach(() => {
  repo = new InMemoryTaskRepository();
  app = createApp(repo);
});

async function createTask(body: object): Promise<Task> {
  const res = await request(app).post('/api/tasks').send(body).expect(201);
  return res.body as Task;
}

describe('tasks API', () => {
  it('creates a task with defaults and a trimmed title', async () => {
    const res = await request(app).post('/api/tasks').send({ title: '  Buy milk  ' }).expect(201);
    const task = res.body as Task;
    expect(task).toMatchObject({ title: 'Buy milk', priority: 'medium', done: false });
    expect(task.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(task.createdAt).toBe(new Date(task.createdAt).toISOString());
    expect(task.updatedAt).toBe(task.createdAt);
    expect(res.headers.location).toBe(`/api/tasks/${task.id}`);
  });

  it('runs the full create, get, list, filter, update, delete flow', async () => {
    const first = await createTask({ title: 'First', description: 'Details', priority: 'high' });
    const second = await createTask({ title: 'Second' });

    const got = await request(app).get(`/api/tasks/${first.id}`).expect(200);
    expect(got.body).toEqual(first);

    const all = await request(app).get('/api/tasks').expect(200);
    expect(all.body).toEqual([second, first]);

    const patched = await request(app)
      .patch(`/api/tasks/${first.id}`)
      .send({ done: true, title: 'Renamed' })
      .expect(200);
    expect(patched.body).toMatchObject({
      id: first.id,
      title: 'Renamed',
      description: 'Details',
      priority: 'high',
      done: true,
      createdAt: first.createdAt,
    });

    const done = await request(app).get('/api/tasks?done=true').expect(200);
    expect(done.body).toEqual([patched.body]);
    const active = await request(app).get('/api/tasks?done=false').expect(200);
    expect(active.body).toEqual([second]);

    await request(app).delete(`/api/tasks/${first.id}`).expect(204);
    await request(app).get(`/api/tasks/${first.id}`).expect(404);
  });

  it('ignores fields the client may not set', async () => {
    const task = await createTask({ title: 'A', id: UNKNOWN_ID, done: true });
    expect(task.id).not.toBe(UNKNOWN_ID);
    expect(task.done).toBe(false);
  });
});

describe('validation', () => {
  it.each([
    ['missing title', {}],
    ['blank title', { title: '   ' }],
    ['long title', { title: 'x'.repeat(201) }],
    ['long description', { title: 'A', description: 'x'.repeat(1001) }],
    ['unknown priority', { title: 'A', priority: 'urgent' }],
  ])('rejects a create with %s', async (_name, body) => {
    const res = await request(app).post('/api/tasks').send(body).expect(400);
    expect(res.body).toMatchObject({ error: 'Validation failed' });
    expect((res.body as { details: unknown[] }).details).toHaveLength(1);
  });

  it('rejects an empty or invalid update', async () => {
    const { id } = await createTask({ title: 'A' });
    await request(app).patch(`/api/tasks/${id}`).send({}).expect(400);
    await request(app).patch(`/api/tasks/${id}`).send({ unknown: 1 }).expect(400);
    await request(app).patch(`/api/tasks/${id}`).send({ done: 'yes' }).expect(400);
  });

  it('rejects a bad id, a bad filter and a missing body', async () => {
    await request(app).get('/api/tasks/not-a-uuid').expect(400);
    await request(app).get('/api/tasks?done=maybe').expect(400);
    await request(app).post('/api/tasks').expect(400);
  });

  it('rejects malformed JSON and bodies over 10kb', async () => {
    const malformed = await request(app)
      .post('/api/tasks')
      .set('Content-Type', 'application/json')
      .send('{"title":')
      .expect(400);
    expect(malformed.body).toEqual({ error: 'Bad request' });
    await request(app)
      .post('/api/tasks')
      .send({ title: 'x'.repeat(11_000) })
      .expect(413);
  });
});

describe('errors', () => {
  it('returns 404 as JSON for unknown tasks and routes', async () => {
    const res = await request(app).get(`/api/tasks/${UNKNOWN_ID}`).expect(404);
    expect(res.body).toEqual({ error: 'Task not found' });
    await request(app).patch(`/api/tasks/${UNKNOWN_ID}`).send({ done: true }).expect(404);
    await request(app).delete(`/api/tasks/${UNKNOWN_ID}`).expect(404);
    const route = await request(app).get('/api/nope').expect(404);
    expect(route.body).toEqual({ error: 'Not found' });
  });

  it('hides internal error details', async () => {
    repo.list = () => Promise.reject(new Error('secret detail'));
    const res = await request(app).get('/api/tasks').expect(500);
    expect(res.body).toEqual({ error: 'Internal server error' });
  });
});
