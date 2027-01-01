import { type FormEvent, useState } from 'react';
import type { Task, TaskPatch } from '../types';
import { PriorityBadge } from './PriorityBadge';

interface Props {
  task: Task;
  onUpdate: (id: string, patch: TaskPatch) => Promise<boolean>;
  onDelete: (id: string) => Promise<boolean>;
}

type Mode = 'view' | 'editing' | 'confirming';

export function TaskItem({ task, onUpdate, onDelete }: Props) {
  const [mode, setMode] = useState<Mode>('view');
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (action: () => Promise<boolean>) => {
    setBusy(true);
    const ok = await action();
    setBusy(false);
    return ok;
  };

  const startEditing = () => {
    setDraft(task.title);
    setMode('editing');
  };

  const saveTitle = async (event: FormEvent) => {
    event.preventDefault();
    const title = draft.trim();
    if (!title) return;
    // Stay in edit mode on failure, so the typed text is not lost.
    if (title === task.title || (await run(() => onUpdate(task.id, { title })))) setMode('view');
  };

  return (
    <li
      className="rounded-xl bg-white p-4 shadow-sm dark:bg-slate-800"
      onKeyDown={(e) => {
        if (e.key === 'Escape') setMode('view');
      }}
    >
      {mode === 'editing' ? (
        <form onSubmit={saveTitle} className="flex flex-wrap gap-2">
          <input
            aria-label={`New title for ${task.title}`}
            className="field min-w-0 flex-1"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={200}
            required
            autoFocus
          />
          <button type="submit" className="btn btn-primary" disabled={busy}>
            Save
          </button>
          <button type="button" className="btn btn-quiet" onClick={() => setMode('view')}>
            Cancel
          </button>
        </form>
      ) : (
        <div className="flex flex-wrap items-start gap-3">
          <input
            type="checkbox"
            className="mt-1 size-5 accent-indigo-600"
            aria-label={`Mark ${task.title} as ${task.done ? 'not done' : 'done'}`}
            checked={task.done}
            disabled={busy}
            onChange={() => run(() => onUpdate(task.id, { done: !task.done }))}
          />
          <div className="min-w-0 flex-1 basis-40">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`font-medium wrap-anywhere ${
                  task.done ? 'text-slate-600 line-through dark:text-slate-400' : ''
                }`}
              >
                {task.title}
              </span>
              <PriorityBadge priority={task.priority} />
            </div>
            {task.description && (
              <p className="mt-1 text-sm wrap-anywhere whitespace-pre-line text-slate-600 dark:text-slate-300">
                {task.description}
              </p>
            )}
          </div>
          {mode === 'confirming' ? (
            <div role="group" aria-label={`Delete ${task.title}?`} className="flex gap-1">
              <button
                type="button"
                className="btn btn-danger"
                disabled={busy}
                autoFocus
                onClick={() => run(() => onDelete(task.id))}
              >
                Confirm delete
              </button>
              <button type="button" className="btn btn-quiet" onClick={() => setMode('view')}>
                Cancel
              </button>
            </div>
          ) : (
            <div className="flex gap-1">
              <button
                type="button"
                className="btn btn-quiet"
                aria-label={`Edit ${task.title}`}
                onClick={startEditing}
              >
                Edit
              </button>
              <button
                type="button"
                className="btn btn-quiet"
                aria-label={`Delete ${task.title}`}
                onClick={() => setMode('confirming')}
              >
                Delete
              </button>
            </div>
          )}
        </div>
      )}
    </li>
  );
}
