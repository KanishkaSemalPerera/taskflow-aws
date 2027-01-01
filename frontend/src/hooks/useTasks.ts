import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../api/client';
import type { NewTask, Task, TaskPatch } from '../types';

const messageOf = (err: unknown) =>
  err instanceof Error ? err.message : 'Something went wrong. Please try again.';

/** Holds the task list and keeps it in step with the API. */
export function useTasks() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    () =>
      api
        .listTasks()
        .then(
          (loaded) => {
            setTasks(loaded);
            setError(null);
          },
          (err: unknown) => setError(messageOf(err)),
        )
        .finally(() => setLoading(false)),
    [],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const retry = () => {
    setLoading(true);
    setError(null);
    return load();
  };

  /** Runs a change and resolves to whether it worked, so forms can keep their input on failure. */
  const run = async (change: () => Promise<void>): Promise<boolean> => {
    try {
      await change();
      setError(null);
      return true;
    } catch (err) {
      setError(messageOf(err));
      return false;
    }
  };

  const addTask = (input: NewTask) =>
    run(async () => {
      const created = await api.createTask(input);
      setTasks((current) => [created, ...current]);
    });

  const updateTask = (id: string, patch: TaskPatch) =>
    run(async () => {
      const updated = await api.updateTask(id, patch);
      setTasks((current) => current.map((task) => (task.id === id ? updated : task)));
    });

  const deleteTask = (id: string) =>
    run(async () => {
      try {
        await api.deleteTask(id);
      } catch (err) {
        // Already deleted elsewhere: the result is what the user wanted.
        if (!(err instanceof ApiError && err.status === 404)) throw err;
      }
      setTasks((current) => current.filter((task) => task.id !== id));
    });

  return { tasks, loading, error, retry, addTask, updateTask, deleteTask };
}
