import { useMemo, useState } from 'react';
import { ArrowUpRight, Check, Plus, Trash2 } from 'lucide-react';
import { TaskItem } from '../types';
import { CURRENT_USER } from '../data/seedData';

interface TasksViewProps {
  tasks: TaskItem[];
  onToggleTask: (taskId: string) => void;
  onAddTask: (task: Omit<TaskItem, 'id'>) => void;
  onDeleteTask: (taskId: string) => void;
  onOpenLinkedThread: (threadId: string) => void;
}

type TaskFilter = 'all' | 'open' | 'completed' | 'high';

export function TasksView({
  tasks,
  onToggleTask,
  onAddTask,
  onDeleteTask,
  onOpenLinkedThread,
}: TasksViewProps) {
  const [filter, setFilter] = useState<TaskFilter>('open');
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [dueDate, setDueDate] = useState('2026-11-30');
  const [priority, setPriority] = useState<'high' | 'normal' | 'low'>('normal');

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (filter === 'open') return !t.completed;
      if (filter === 'completed') return t.completed;
      if (filter === 'high') return !t.completed && t.priority === 'high';
      return true;
    });
  }, [tasks, filter]);

  const openCount = tasks.filter((t) => !t.completed).length;
  const completedCount = tasks.filter((t) => t.completed).length;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddTask({
      title: title.trim(),
      notes: notes.trim(),
      dueDate,
      priority,
      completed: false,
      assignee: CURRENT_USER.name,
    });
    setTitle('');
    setNotes('');
    setPriority('normal');
  };

  return (
    <div className="flex-1 overflow-y-auto bg-white dark:bg-slate-950">
      <div className="max-w-5xl mx-auto px-6 py-8 space-y-6">
        {/* Header & Segmented Filter */}
        <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h1 className="text-xl font-semibold text-slate-950 dark:text-white">
              Tasks &amp; Mail Follow-Ups
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
              {openCount} open · {completedCount} completed · Synchronized with CalDAV VTODO
            </p>
          </div>

          <div className="flex items-center p-0.5 bg-slate-100 dark:bg-slate-900 rounded-md">
            {(
              [
                { id: 'open', label: 'Open' },
                { id: 'high', label: 'High Priority' },
                { id: 'completed', label: 'Completed' },
                { id: 'all', label: 'All' },
              ] as Array<{ id: TaskFilter; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  filter === tab.id
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Inline Task Composer */}
        <form
          onSubmit={handleCreate}
          className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 space-y-3"
        >
          <div className="grid grid-cols-1 md:grid-cols-[1fr_140px_130px_auto] gap-2.5">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Add an action item or mail follow-up..."
              className="px-3 py-2 text-sm rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
            />
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="px-2.5 py-2 text-xs font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as 'high' | 'normal' | 'low')}
              className="px-2.5 py-2 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              <option value="high">High priority</option>
              <option value="normal">Normal priority</option>
              <option value="low">Low priority</option>
            </select>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Task
            </button>
          </div>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional context or acceptance note..."
            className="w-full px-3 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 focus:outline-none focus:border-blue-600"
          />
        </form>

        {/* Task List */}
        <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
          {filteredTasks.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No tasks in this view.
            </div>
          ) : (
            filteredTasks.map((task) => (
              <div
                key={task.id}
                className="flex items-start justify-between gap-4 p-4 bg-white dark:bg-slate-950 hover:bg-slate-50/70 dark:hover:bg-slate-900/40 transition-colors"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => onToggleTask(task.id)}
                    aria-label={task.completed ? 'Mark incomplete' : 'Mark complete'}
                    className={`mt-0.5 h-5 w-5 rounded border flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                      task.completed
                        ? 'bg-blue-700 border-blue-700 text-white'
                        : 'border-slate-300 dark:border-slate-600 hover:border-blue-600'
                    }`}
                  >
                    {task.completed && <Check className="w-3.5 h-3.5" />}
                  </button>

                  <div className="min-w-0">
                    <div
                      className={`text-sm font-medium ${
                        task.completed
                          ? 'line-through text-slate-400 dark:text-slate-500'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {task.title}
                    </div>
                    {task.notes && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                        {task.notes}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-2 mt-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono tabular-nums">Due {task.dueDate}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          task.priority === 'high'
                            ? 'text-red-700 dark:text-red-400 font-medium'
                            : ''
                        }
                      >
                        {task.priority === 'high'
                          ? 'High priority'
                          : task.priority === 'normal'
                            ? 'Normal'
                            : 'Low'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{task.assignee}</span>

                      {task.linkedThreadId && task.linkedSubject && (
                        <>
                          <span aria-hidden="true">·</span>
                          <button
                            type="button"
                            onClick={() => onOpenLinkedThread(task.linkedThreadId!)}
                            className="inline-flex items-center gap-0.5 text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                          >
                            <span className="truncate max-w-[260px]">{task.linkedSubject}</span>
                            <ArrowUpRight className="w-3 h-3 shrink-0" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onDeleteTask(task.id)}
                  className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded shrink-0 cursor-pointer"
                  aria-label={`Delete ${task.title}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
