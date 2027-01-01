import { useState } from 'react';
import { ErrorBanner } from './components/ErrorBanner';
import { FilterTabs } from './components/FilterTabs';
import { Footer } from './components/Footer';
import { TaskForm } from './components/TaskForm';
import { TaskList } from './components/TaskList';
import { ThemeToggle } from './components/ThemeToggle';
import { useTasks } from './hooks/useTasks';
import type { Filter } from './types';

export function App() {
  const { tasks, loading, error, retry, addTask, updateTask, deleteTask } = useTasks();
  const [filter, setFilter] = useState<Filter>('all');

  const active = tasks.filter((task) => !task.done);
  const done = tasks.filter((task) => task.done);
  const visible = { all: tasks, active, done }[filter];
  const counts = { all: tasks.length, active: active.length, done: done.length };
  // If the first load failed we do not know whether there are tasks, so don't claim "no tasks".
  const showList = loading || tasks.length > 0 || !error;

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 dark:bg-slate-900 dark:text-slate-100">
      <div className="mx-auto flex min-h-screen max-w-3xl flex-col gap-6 px-4 pt-6">
        <header className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">TaskFlow</h1>
          <ThemeToggle />
        </header>
        <main className="flex-1 space-y-6">
          {error && <ErrorBanner message={error} onRetry={() => void retry()} />}
          <TaskForm onAdd={addTask} />
          <section aria-label="Tasks" className="space-y-4">
            <FilterTabs value={filter} counts={counts} onChange={setFilter} />
            {showList && (
              <TaskList
                tasks={visible}
                filter={filter}
                loading={loading}
                onUpdate={updateTask}
                onDelete={deleteTask}
              />
            )}
          </section>
        </main>
        <Footer />
      </div>
    </div>
  );
}
