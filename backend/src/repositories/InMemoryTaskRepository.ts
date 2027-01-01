import type { CreateTaskInput, Task, UpdateTaskInput } from '../schemas.js';
import { newTask } from './newTask.js';
import type { TaskRepository } from './TaskRepository.js';

/** For local development and tests. Data is lost on restart and not shared between instances. */
export class InMemoryTaskRepository implements TaskRepository {
  readonly storage = 'memory';
  private readonly tasks = new Map<string, Task>();

  async checkReady(): Promise<void> {}

  async list(filter: { done?: boolean } = {}): Promise<Task[]> {
    // A Map keeps insertion order, so reversing gives newest first.
    return [...this.tasks.values()]
      .filter((task) => filter.done === undefined || task.done === filter.done)
      .reverse();
  }

  async get(id: string): Promise<Task | undefined> {
    return this.tasks.get(id);
  }

  async create(input: CreateTaskInput): Promise<Task> {
    const task = newTask(input);
    this.tasks.set(task.id, task);
    return task;
  }

  async update(id: string, patch: UpdateTaskInput): Promise<Task | undefined> {
    const current = this.tasks.get(id);
    if (!current) return undefined;
    const updated = { ...current, ...patch, updatedAt: new Date().toISOString() };
    this.tasks.set(id, updated);
    return updated;
  }

  async delete(id: string): Promise<boolean> {
    return this.tasks.delete(id);
  }
}
