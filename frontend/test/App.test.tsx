import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import { jsonResponse, makeTask } from './helpers';

const info = {
  app: 'taskflow',
  version: '1.2.3',
  environment: 'test',
  storage: 'memory',
  hostname: 'pod-1',
};
const active = makeTask();
const done = makeTask({ id: '2', title: 'Ship it', done: true });

const handleTasks = vi.fn<(init?: RequestInit) => Promise<Response>>();

beforeEach(() => {
  handleTasks.mockReset().mockImplementation(async () => jsonResponse([active, done]));
  vi.stubGlobal('fetch', (path: string, init?: RequestInit) =>
    path === '/api/info' ? Promise.resolve(jsonResponse(info)) : handleTasks(init),
  );
});

describe('App', () => {
  it('loads and filters tasks, and shows which host answered', async () => {
    render(<App />);
    expect(await screen.findByText('Write docs')).toBeInTheDocument();
    expect(await screen.findByText('Host: pod-1')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Done (1)' }));
    expect(screen.queryByText('Write docs')).not.toBeInTheDocument();
    expect(screen.getByText('Ship it')).toBeInTheDocument();
  });

  it('adds a task and clears the form', async () => {
    render(<App />);
    await screen.findByText('Write docs');
    handleTasks.mockImplementation(async (init) => {
      const body = JSON.parse(init?.body as string) as object;
      return jsonResponse(makeTask({ id: '3', ...body }), 201);
    });
    await userEvent.type(screen.getByLabelText('Title'), 'New one');
    await userEvent.click(screen.getByRole('button', { name: 'Add task' }));
    expect(await screen.findByText('New one')).toBeInTheDocument();
    expect(screen.getByLabelText('Title')).toHaveValue('');
  });

  it('shows an error when the API is unreachable, and recovers on Retry', async () => {
    handleTasks.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    render(<App />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach');
    expect(screen.queryByText(/No tasks yet/)).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Write docs')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('remembers the chosen theme', async () => {
    render(<App />);
    await userEvent.click(screen.getByRole('button', { name: 'Switch to dark mode' }));
    expect(document.documentElement).toHaveClass('dark');
    expect(localStorage.getItem('taskflow-theme')).toBe('dark');
  });
});
