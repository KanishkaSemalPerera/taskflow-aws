import type { ApiInfo, NewTask, Task, TaskPatch } from '../types';

const UNREACHABLE = 'Cannot reach the TaskFlow API. Check your connection and try again.';

export class ApiError extends Error {
  /** HTTP status, or 0 when there was no response at all. */
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

interface ErrorBody {
  error?: string;
  details?: { path: string; message: string }[];
}

async function toApiError(res: Response): Promise<ApiError> {
  // A proxy or load balancer answers with HTML or nothing when the API is down.
  const body = (await res.json().catch(() => null)) as ErrorBody | null;
  if (!body?.error) {
    return new ApiError(
      res.status,
      res.status >= 500 ? UNREACHABLE : `Request failed (${res.status})`,
    );
  }
  const details = body.details?.map((d) => (d.path ? `${d.path}: ${d.message}` : d.message));
  return new ApiError(
    res.status,
    details?.length ? `${body.error} (${details.join('; ')})` : body.error,
  );
}

/** Paths are always relative, so the app works on any host that serves it. */
async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      ...(body !== undefined && {
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
    });
  } catch {
    throw new ApiError(0, UNREACHABLE);
  }
  if (!res.ok) throw await toApiError(res);
  if (res.status === 204) return undefined as T;
  try {
    return (await res.json()) as T;
  } catch {
    // For example, a misrouted /api request that returned index.html.
    throw new ApiError(res.status, 'The server sent an unexpected response.');
  }
}

const taskPath = (id: string) => `/api/tasks/${encodeURIComponent(id)}`;

export const api = {
  listTasks: () => request<Task[]>('/api/tasks'),
  createTask: (task: NewTask) => request<Task>('/api/tasks', 'POST', task),
  updateTask: (id: string, patch: TaskPatch) => request<Task>(taskPath(id), 'PATCH', patch),
  deleteTask: (id: string) => request<void>(taskPath(id), 'DELETE'),
  getInfo: () => request<ApiInfo>('/api/info'),
};
