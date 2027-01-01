import type { CreateTaskInput, Task, UpdateTaskInput } from '../schemas.js';

export interface TaskRepository {
  /** Shown by /ready and /api/info. */
  readonly storage: 'memory' | 'dynamodb';
  /** Rejects when the storage cannot serve requests. */
  checkReady(): Promise<void>;
  /** Newest first. */
  list(filter?: { done?: boolean }): Promise<Task[]>;
  get(id: string): Promise<Task | undefined>;
  create(input: CreateTaskInput): Promise<Task>;
  /** Resolves to undefined when the task does not exist. */
  update(id: string, patch: UpdateTaskInput): Promise<Task | undefined>;
  /** Resolves to false when the task does not exist. */
  delete(id: string): Promise<boolean>;
}
