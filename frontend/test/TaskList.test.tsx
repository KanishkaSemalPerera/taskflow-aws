import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TaskList } from '../src/components/TaskList';
import type { Task, TaskPatch } from '../src/types';
import { makeTask } from './helpers';

const onUpdate = vi.fn<(id: string, patch: TaskPatch) => Promise<boolean>>();
const onDelete = vi.fn<(id: string) => Promise<boolean>>();

function renderList(tasks: Task[], loading = false) {
  render(
    <TaskList
      tasks={tasks}
      filter="all"
      loading={loading}
      onUpdate={onUpdate}
      onDelete={onDelete}
    />,
  );
}

beforeEach(() => {
  onUpdate.mockReset().mockResolvedValue(true);
  onDelete.mockReset().mockResolvedValue(true);
});

describe('TaskList', () => {
  it('shows the loading and empty states', () => {
    renderList([], true);
    expect(screen.getByRole('status')).toHaveTextContent('Loading');
    renderList([]);
    expect(screen.getByText(/No tasks yet/)).toBeInTheDocument();
  });

  it('shows title, description and priority', () => {
    renderList([makeTask({ description: 'For the README' })]);
    expect(screen.getByText('Write docs')).toBeInTheDocument();
    expect(screen.getByText('For the README')).toBeInTheDocument();
    expect(screen.getByText('high')).toBeInTheDocument();
  });

  it('toggles done', async () => {
    renderList([makeTask()]);
    await userEvent.click(screen.getByRole('checkbox', { name: 'Mark Write docs as done' }));
    expect(onUpdate).toHaveBeenCalledWith('1', { done: true });
  });

  it('edits the title with the keyboard', async () => {
    renderList([makeTask()]);
    await userEvent.click(screen.getByRole('button', { name: 'Edit Write docs' }));
    const input = screen.getByRole('textbox');
    expect(input).toHaveFocus();
    await userEvent.clear(input);
    await userEvent.type(input, 'Write tests{Enter}');
    expect(onUpdate).toHaveBeenCalledWith('1', { title: 'Write tests' });
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('keeps the typed title when saving fails, and cancels on Escape', async () => {
    onUpdate.mockResolvedValue(false);
    renderList([makeTask()]);
    await userEvent.click(screen.getByRole('button', { name: 'Edit Write docs' }));
    await userEvent.type(screen.getByRole('textbox'), '!{Enter}');
    expect(screen.getByRole('textbox')).toHaveValue('Write docs!');
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('deletes only after confirmation', async () => {
    renderList([makeTask()]);
    await userEvent.click(screen.getByRole('button', { name: 'Delete Write docs' }));
    expect(onDelete).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Confirm delete' }));
    expect(onDelete).toHaveBeenCalledWith('1');
  });
});
