import { z } from 'zod';

const title = z.string().trim().min(1).max(200);
const description = z.string().trim().max(1000);
const priority = z.enum(['low', 'medium', 'high']);

export const createTaskSchema = z.object({
  title,
  description: description.optional(),
  priority: priority.default('medium'),
});

export const updateTaskSchema = z
  .object({
    title: title.optional(),
    description: description.optional(),
    priority: priority.optional(),
    done: z.boolean().optional(),
  })
  .refine((patch) => Object.values(patch).some((value) => value !== undefined), {
    message: 'Provide at least one of: title, description, priority, done',
  });

export const taskIdSchema = z.object({ id: z.uuid() });

export const listQuerySchema = z.object({
  done: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
});

export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;

export interface Task {
  id: string;
  title: string;
  description?: string;
  priority: z.infer<typeof priority>;
  done: boolean;
  createdAt: string;
  updatedAt: string;
}
