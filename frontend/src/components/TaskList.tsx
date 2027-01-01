import type { Filter, Task, TaskPatch } from '../types';
import { TaskItem } from './TaskItem';

const EMPTY_TEXT: Record<Filter, string> = {
  all: 'No tasks yet. Add your first one above.',
  active: 'Nothing left to do. Nice work!',
  done: 'No finished tasks yet.',
};

interface Props {
  /** Already filtered. */
  tasks: Task[];
  filter: Filter;
  loading: boolean;
  onUpdate: (id: string, patch: TaskPatch) => Promise<boolean>;
  onDelete: (id: string) => Promise<boolean>;
}

export function TaskList({ tasks, filter, loading, onUpdate, onDelete }: Props) {
  if (loading) {
    return (
      <p role="status" className="animate-pulse py-10 text-center">
        Loading tasks…
      </p>
    );
  }
  if (tasks.length === 0) {
    return (
      <p className="rounded-xl border-2 border-dashed border-slate-300 py-10 text-center text-slate-600 dark:border-slate-700 dark:text-slate-300">
        {EMPTY_TEXT[filter]}
      </p>
    );
  }
  return (
    <ul className="space-y-3">
      {tasks.map((task) => (
        <TaskItem key={task.id} task={task} onUpdate={onUpdate} onDelete={onDelete} />
      ))}
    </ul>
  );
}
