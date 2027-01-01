import { type FormEvent, useId, useState } from 'react';
import { type NewTask, PRIORITIES, type Priority } from '../types';

interface Props {
  /** Resolves to false when saving failed. */
  onAdd: (task: NewTask) => Promise<boolean>;
}

export function TaskForm({ onAdd }: Props) {
  const id = useId();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<Priority>('medium');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim() || saving) return;
    setSaving(true);
    const added = await onAdd({
      title: title.trim(),
      description: description.trim() || undefined,
      priority,
    });
    setSaving(false);
    if (added) {
      setTitle('');
      setDescription('');
      setPriority('medium');
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-xl bg-white p-4 shadow-sm sm:p-6 dark:bg-slate-800"
    >
      <h2 className="text-lg font-semibold">Add a task</h2>
      <div className="grid gap-4 sm:grid-cols-[1fr_10rem]">
        <div>
          <label htmlFor={`${id}-title`} className="mb-1 block text-sm font-medium">
            Title
          </label>
          <input
            id={`${id}-title`}
            className="field"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={200}
            required
          />
        </div>
        <div>
          <label htmlFor={`${id}-priority`} className="mb-1 block text-sm font-medium">
            Priority
          </label>
          <select
            id={`${id}-priority`}
            className="field capitalize"
            value={priority}
            onChange={(e) => setPriority(e.target.value as Priority)}
          >
            {PRIORITIES.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label htmlFor={`${id}-description`} className="mb-1 block text-sm font-medium">
          Description (optional)
        </label>
        <textarea
          id={`${id}-description`}
          className="field"
          rows={2}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={1000}
        />
      </div>
      <button type="submit" className="btn btn-primary" disabled={saving}>
        {saving ? 'Adding…' : 'Add task'}
      </button>
    </form>
  );
}
