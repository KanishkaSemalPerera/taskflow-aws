import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../src/api/client';
import { jsonResponse, makeTask } from './helpers';

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

describe('api client', () => {
  it('lists tasks from a relative path', async () => {
    fetchMock.mockResolvedValue(jsonResponse([makeTask()]));
    await expect(api.listTasks()).resolves.toEqual([makeTask()]);
    expect(fetchMock).toHaveBeenCalledWith('/api/tasks', { method: 'GET' });
  });

  it('sends JSON when creating and updating', async () => {
    fetchMock.mockImplementation(async () => jsonResponse(makeTask()));
    const headers = { 'Content-Type': 'application/json' };

    await api.createTask({ title: 'A', priority: 'low' });
    expect(fetchMock).toHaveBeenLastCalledWith('/api/tasks', {
      method: 'POST',
      headers,
      body: '{"title":"A","priority":"low"}',
    });

    await api.updateTask('1', { done: true });
    expect(fetchMock).toHaveBeenLastCalledWith('/api/tasks/1', {
      method: 'PATCH',
      headers,
      body: '{"done":true}',
    });
  });

  it('handles the empty response of a delete', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    await expect(api.deleteTask('1')).resolves.toBeUndefined();
  });

  it('includes validation details in the error', async () => {
    const body = { error: 'Validation failed', details: [{ path: 'title', message: 'Too long' }] };
    fetchMock.mockResolvedValue(jsonResponse(body, 400));
    await expect(api.listTasks()).rejects.toMatchObject({
      status: 400,
      message: 'Validation failed (title: Too long)',
    });
  });

  it('reports an unreachable API, directly or behind a proxy', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await expect(api.listTasks()).rejects.toMatchObject({
      status: 0,
      message: expect.stringContaining('Cannot reach'),
    });
    fetchMock.mockResolvedValueOnce(new Response('<html>Bad Gateway</html>', { status: 502 }));
    await expect(api.listTasks()).rejects.toMatchObject({
      status: 502,
      message: expect.stringContaining('Cannot reach'),
    });
  });

  it('rejects a successful response that is not JSON', async () => {
    fetchMock.mockResolvedValue(new Response('<!doctype html>'));
    await expect(api.getInfo()).rejects.toThrow('unexpected response');
  });
});
