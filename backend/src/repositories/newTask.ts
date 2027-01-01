import { randomUUID } from 'node:crypto';
import type { CreateTaskInput, Task } from '../schemas.js';

export function newTask(input: CreateTaskInput): Task {
  const now = new Date().toISOString();
  return { id: randomUUID(), ...input, done: false, createdAt: now, updatedAt: now };
}
