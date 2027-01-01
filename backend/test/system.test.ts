import { hostname } from 'node:os';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { InMemoryTaskRepository } from '../src/repositories/InMemoryTaskRepository.js';

let repo: InMemoryTaskRepository;
let app: ReturnType<typeof createApp>;

beforeEach(() => {
  repo = new InMemoryTaskRepository();
  app = createApp(repo, loadConfig({ APP_VERSION: '1.2.3', APP_ENV: 'test' }));
});

describe('GET /health', () => {
  it('returns ok even when the storage is down', async () => {
    repo.checkReady = () => Promise.reject(new Error('down'));
    const res = await request(app).get('/health').expect(200);
    expect(res.body).toEqual({ status: 'ok' });
  });
});

describe('GET /ready', () => {
  it('returns ready when the storage works', async () => {
    const res = await request(app).get('/ready').expect(200);
    expect(res.body).toEqual({ status: 'ready', storage: 'memory' });
  });

  it('returns 503 without details when the storage is down', async () => {
    repo.checkReady = () => Promise.reject(new Error('secret detail'));
    const res = await request(app).get('/ready').expect(503);
    expect(res.body).toEqual({ status: 'not ready', storage: 'memory' });
  });
});

describe('GET /api/info', () => {
  it('describes the running instance', async () => {
    const res = await request(app).get('/api/info').expect(200);
    expect(res.body).toEqual({
      app: 'taskflow',
      version: '1.2.3',
      environment: 'test',
      storage: 'memory',
      hostname: hostname(),
    });
  });
});

describe('GET /metrics', () => {
  it('exposes default and HTTP metrics', async () => {
    await request(app).get('/health');
    const res = await request(app).get('/metrics').expect(200);
    expect(res.headers['content-type']).toContain('text/plain');
    expect(res.text).toContain('process_cpu_user_seconds_total');
    expect(res.text).toContain('http_requests_total{method="GET",route="/health",status="200"} 1');
    expect(res.text).toContain('http_request_duration_seconds_bucket');
  });

  it('labels requests with the route pattern, including failed ones', async () => {
    const id = '7f2c1d7e-6c0e-4a53-9d0c-0a3d4ab9a111';
    await request(app).get(`/api/tasks/${id}`).expect(404);
    await request(app).post('/api/tasks').send({}).expect(400);
    await request(app).get('/no/such/page').expect(404);
    const { text } = await request(app).get('/metrics');
    expect(text).toContain('{method="GET",route="/api/tasks/:id",status="404"} 1');
    expect(text).toContain('{method="POST",route="/api/tasks",status="400"} 1');
    expect(text).toContain('{method="GET",route="unmatched",status="404"} 1');
    expect(text).not.toContain(id);
  });
});

describe('request id', () => {
  it('reuses a valid incoming id', async () => {
    const res = await request(app).get('/health').set('x-request-id', 'abc-123');
    expect(res.headers['x-request-id']).toBe('abc-123');
  });

  it('generates one when missing or invalid', async () => {
    const missing = await request(app).get('/health');
    const invalid = await request(app).get('/health').set('x-request-id', 'not valid!');
    expect(missing.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
    expect(invalid.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
  });
});
