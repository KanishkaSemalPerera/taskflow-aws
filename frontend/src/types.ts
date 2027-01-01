export const PRIORITIES = ['low', 'medium', 'high'] as const;
export type Priority = (typeof PRIORITIES)[number];

export interface Task {
  id: string;
  title: string;
  description?: string;
  priority: Priority;
  done: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface NewTask {
  title: string;
  description?: string;
  priority: Priority;
}

export type TaskPatch = Partial<NewTask & { done: boolean }>;

export interface ApiInfo {
  app: string;
  version: string;
  environment: string;
  storage: string;
  hostname: string;
}

export type Filter = 'all' | 'active' | 'done';
