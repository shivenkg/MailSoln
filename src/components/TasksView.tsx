import { useEffect, useMemo, useState, type DragEvent, type KeyboardEvent } from 'react';
import {
  ArrowUpRight,
  Bell,
  BellOff,
  BellRing,
  CalendarRange,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  CornerDownRight,
  Filter,
  GripVertical,
  List,
  ListChecks,
  Plus,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { TaskItem } from '../types';
import { CURRENT_USER, INITIAL_TASK_CATEGORIES } from '../data/seedData';
import { TaskGanttTimeline } from './TaskGanttTimeline';

interface TasksViewProps {
  tasks: TaskItem[];
  categories?: string[];
  currentUserName?: string;
  onToggleTask: (taskId: string) => void;
  onAddTask: (task: Omit<TaskItem, 'id'>) => void;
  onDeleteTask: (taskId: string) => void;
  onReorderTask: (sourceTaskId: string, targetTaskId: string, position: 'before' | 'after') => void;
  onSetTaskReminder: (taskId: string, remindAt: string | null) => void;
  onDismissTaskReminder: (taskId: string) => void;
  onUpdateTaskCategories: (taskId: string, categories: string[]) => void;
  onAddCategory: (category: string) => void;
  onAddSubTask: (
    taskId: string,
    subTask: { title: string; startDate?: string; dueDate?: string; assignee?: string }
  ) => void;
  onToggleSubTask: (taskId: string, subTaskId: string) => void;
  onDeleteSubTask: (taskId: string, subTaskId: string) => void;
  onUpdateTaskDates: (taskId: string, startDate: string, dueDate: string) => void;
  onUpdateSubTaskDates: (
    taskId: string,
    subTaskId: string,
    startDate: string,
    dueDate: string
  ) => void;
  onOpenLinkedThread: (threadId: string) => void;
}

type TaskFilter = 'all' | 'open' | 'completed' | 'high';

const EXACT_PROGRESS_WIDTH_CLASSES: Record<number, string> = {
  0: 'w-0',
  5: 'w-[5%]',
  10: 'w-[10%]',
  15: 'w-[15%]',
  17: 'w-1/6',
  20: 'w-1/5',
  25: 'w-1/4',
  30: 'w-[30%]',
  33: 'w-1/3',
  35: 'w-[35%]',
  40: 'w-2/5',
  45: 'w-[45%]',
  50: 'w-1/2',
  55: 'w-[55%]',
  60: 'w-3/5',
  65: 'w-[65%]',
  67: 'w-2/3',
  70: 'w-[70%]',
  75: 'w-3/4',
  80: 'w-4/5',
  83: 'w-5/6',
  85: 'w-[85%]',
  90: 'w-[90%]',
  95: 'w-[95%]',
  100: 'w-full',
};

function getProgressWidthClass(pct: number): string {
  const clamped = Math.max(0, Math.min(100, Math.round(pct)));
  if (EXACT_PROGRESS_WIDTH_CLASSES[clamped]) {
    return EXACT_PROGRESS_WIDTH_CLASSES[clamped];
  }
  const roundedStep = Math.round(clamped / 5) * 5;
  return EXACT_PROGRESS_WIDTH_CLASSES[roundedStep] ?? 'w-0';
}

function getCategoryStyleClasses(label: string): string {
  const key = label.trim().toLowerCase();
  if (key === 'urgent') {
    return 'border-red-200 dark:border-red-900/80 bg-red-50/80 dark:bg-red-950/40 text-red-700 dark:text-red-300';
  }
  if (key === 'work') {
    return 'border-blue-200 dark:border-blue-900/80 bg-blue-50/80 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300';
  }
  if (key === 'personal') {
    return 'border-violet-200 dark:border-violet-900/80 bg-violet-50/80 dark:bg-violet-950/40 text-violet-700 dark:text-violet-300';
  }
  if (key === 'security') {
    return 'border-amber-200 dark:border-amber-900/80 bg-amber-50/80 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300';
  }
  if (key === 'compliance') {
    return 'border-emerald-200 dark:border-emerald-900/80 bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300';
  }
  return 'border-slate-200 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200';
}

function toDateTimeLocalValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

function getDefaultReminderLocalValue(): string {
  const next = new Date(Date.now() + 15 * 60 * 1000);
  next.setSeconds(0, 0);
  return toDateTimeLocalValue(next);
}

function formatReminderLabel(isoString: string, nowMs: number): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  const diffMs = date.getTime() - nowMs;
  const timePart = date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

  if (diffMs > 0 && diffMs < 60 * 60 * 1000) {
    const mins = Math.max(1, Math.ceil(diffMs / 60000));
    return `in ${mins}m (${timePart})`;
  }

  const now = new Date(nowMs);
  const isToday =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (isToday) {
    return `Today, ${timePart}`;
  }

  const tomorrow = new Date(nowMs);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const isTomorrow =
    date.getFullYear() === tomorrow.getFullYear() &&
    date.getMonth() === tomorrow.getMonth() &&
    date.getDate() === tomorrow.getDate();
  if (isTomorrow) {
    return `Tomorrow, ${timePart}`;
  }

  return `${date.toLocaleDateString([], { month: 'short', day: 'numeric' })}, ${timePart}`;
}

export function TasksView({
  tasks,
  categories = INITIAL_TASK_CATEGORIES,
  currentUserName = CURRENT_USER.name,
  onToggleTask,
  onAddTask,
  onDeleteTask,
  onReorderTask,
  onSetTaskReminder,
  onDismissTaskReminder,
  onUpdateTaskCategories,
  onAddCategory,
  onAddSubTask,
  onToggleSubTask,
  onDeleteSubTask,
  onUpdateTaskDates,
  onUpdateSubTaskDates,
  onOpenLinkedThread,
}: TasksViewProps) {
  const [viewMode, setViewMode] = useState<'list' | 'timeline'>('list');
  const [filter, setFilter] = useState<TaskFilter>('open');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [startDate, setStartDate] = useState('2026-11-28');
  const [dueDate, setDueDate] = useState('2026-12-01');
  const [priority, setPriority] = useState<'high' | 'normal' | 'low'>('normal');
  const [newTaskCategories, setNewTaskCategories] = useState<string[]>(['Work']);
  const [composerCustomLabel, setComposerCustomLabel] = useState('');
  const [newTaskReminderLocal, setNewTaskReminderLocal] = useState('');

  // Track explicitly collapsed task IDs (tasks with sub-tasks default to expanded)
  const [collapsedTaskIds, setCollapsedTaskIds] = useState<Record<string, boolean>>({});
  // Track which parent task currently has its inline sub-task composer open
  const [addingSubTaskForId, setAddingSubTaskForId] = useState<string | null>(null);
  const [subTaskTitle, setSubTaskTitle] = useState('');
  const [subTaskStartDate, setSubTaskStartDate] = useState('');
  const [subTaskDueDate, setSubTaskDueDate] = useState('');

  // Track which task currently has its inline Remind Me panel open
  const [editingReminderForId, setEditingReminderForId] = useState<string | null>(null);
  const [reminderInputLocal, setReminderInputLocal] = useState('');
  const [reminderError, setReminderError] = useState<string | null>(null);
  const [nowTickMs, setNowTickMs] = useState(() => Date.now());

  // Track which task currently has its inline Labels / Category editor open
  const [editingLabelsForId, setEditingLabelsForId] = useState<string | null>(null);
  const [taskCustomLabelInput, setTaskCustomLabelInput] = useState('');

  // Drag-and-drop task prioritization state
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{
    taskId: string;
    position: 'before' | 'after';
  } | null>(null);

  // Merge configured categories with any custom labels already attached to tasks
  const availableCategories = useMemo(() => {
    const seen = new Map<string, string>();
    for (const cat of categories) {
      const cleaned = cat.trim();
      if (cleaned && !seen.has(cleaned.toLowerCase())) {
        seen.set(cleaned.toLowerCase(), cleaned);
      }
    }
    for (const task of tasks) {
      for (const cat of task.categories ?? []) {
        const cleaned = cat.trim();
        if (cleaned && !seen.has(cleaned.toLowerCase())) {
          seen.set(cleaned.toLowerCase(), cleaned);
        }
      }
    }
    return Array.from(seen.values());
  }, [categories, tasks]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    let uncategorized = 0;
    for (const task of tasks) {
      const list = task.categories ?? [];
      if (list.length === 0) {
        uncategorized += 1;
      } else {
        for (const cat of list) {
          counts[cat] = (counts[cat] ?? 0) + 1;
        }
      }
    }
    return { counts, uncategorized };
  }, [tasks]);

  const scheduledReminderCount = useMemo(
    () => tasks.filter((t) => !t.completed && t.reminder?.status === 'scheduled').length,
    [tasks]
  );

  // Refresh relative countdown labels every 15s while reminders are scheduled
  useEffect(() => {
    if (scheduledReminderCount === 0) return;
    const timer = window.setInterval(() => setNowTickMs(Date.now()), 15000);
    return () => window.clearInterval(timer);
  }, [scheduledReminderCount]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (filter === 'open' && t.completed) return false;
      if (filter === 'completed' && !t.completed) return false;
      if (filter === 'high' && (t.completed || t.priority !== 'high')) return false;

      if (selectedCategory === '__uncategorized__') {
        if ((t.categories ?? []).length > 0) return false;
      } else if (selectedCategory !== 'all') {
        const taskCats = t.categories ?? [];
        if (!taskCats.some((c) => c.toLowerCase() === selectedCategory.toLowerCase())) {
          return false;
        }
      }
      return true;
    });
  }, [tasks, filter, selectedCategory]);

  const openCount = tasks.filter((t) => !t.completed).length;
  const completedCount = tasks.filter((t) => t.completed).length;
  const { totalSubTasks, completedSubTasks } = useMemo(() => {
    let total = 0;
    let done = 0;
    for (const task of tasks) {
      const list = task.subTasks ?? [];
      total += list.length;
      done += list.filter((st) => st.completed).length;
    }
    return { totalSubTasks: total, completedSubTasks: done };
  }, [tasks]);

  const toggleNewTaskCategory = (label: string) => {
    setNewTaskCategories((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label]
    );
  };

  const handleAddComposerCustomLabel = () => {
    const cleaned = composerCustomLabel.trim();
    if (!cleaned) return;
    const existing = availableCategories.find(
      (c) => c.toLowerCase() === cleaned.toLowerCase()
    );
    const resolved = existing ?? cleaned;
    if (!existing) {
      onAddCategory(resolved);
    }
    setNewTaskCategories((prev) =>
      prev.includes(resolved) ? prev : [...prev, resolved]
    );
    setComposerCustomLabel('');
  };

  const handleToggleTaskLabel = (task: TaskItem, label: string) => {
    const current = task.categories ?? [];
    const exists = current.some((c) => c.toLowerCase() === label.toLowerCase());
    const next = exists
      ? current.filter((c) => c.toLowerCase() !== label.toLowerCase())
      : [...current, label];
    onUpdateTaskCategories(task.id, next);
  };

  const handleAddCustomLabelToTask = (e: React.FormEvent, task: TaskItem) => {
    e.preventDefault();
    const cleaned = taskCustomLabelInput.trim();
    if (!cleaned) return;
    const existing = availableCategories.find(
      (c) => c.toLowerCase() === cleaned.toLowerCase()
    );
    const resolved = existing ?? cleaned;
    if (!existing) {
      onAddCategory(resolved);
    }
    const current = task.categories ?? [];
    if (!current.some((c) => c.toLowerCase() === resolved.toLowerCase())) {
      onUpdateTaskCategories(task.id, [...current, resolved]);
    }
    setTaskCustomLabelInput('');
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    let reminder: TaskItem['reminder'] = undefined;
    if (newTaskReminderLocal) {
      const parsed = new Date(newTaskReminderLocal);
      if (!Number.isNaN(parsed.getTime())) {
        reminder = {
          remindAt: parsed.toISOString(),
          status: 'scheduled',
        };
      }
    }
    const resolvedStart = startDate.trim() || dueDate;
    const resolvedDue =
      dueDate && resolvedStart && dueDate < resolvedStart ? resolvedStart : dueDate;
    onAddTask({
      title: title.trim(),
      notes: notes.trim(),
      startDate: resolvedStart,
      dueDate: resolvedDue,
      priority,
      completed: false,
      assignee: currentUserName,
      categories: newTaskCategories,
      subTasks: [],
      reminder,
    });
    setTitle('');
    setNotes('');
    setPriority('normal');
    setNewTaskReminderLocal('');
  };

  const toggleExpandTask = (taskId: string) => {
    setCollapsedTaskIds((prev) => ({
      ...prev,
      [taskId]: !prev[taskId],
    }));
  };

  const handleSetAllCollapsed = (collapsed: boolean) => {
    if (!collapsed) {
      setCollapsedTaskIds({});
      return;
    }
    const next: Record<string, boolean> = {};
    for (const t of tasks) {
      if ((t.subTasks?.length ?? 0) > 0) {
        next[t.id] = true;
      }
    }
    setCollapsedTaskIds(next);
  };

  const openSubTaskComposer = (task: TaskItem) => {
    setAddingSubTaskForId(task.id);
    setSubTaskTitle('');
    setSubTaskStartDate(task.startDate || task.dueDate || '');
    setSubTaskDueDate(task.dueDate || '');
    setCollapsedTaskIds((prev) => {
      if (!prev[task.id]) return prev;
      const next = { ...prev };
      delete next[task.id];
      return next;
    });
  };

  const closeSubTaskComposer = () => {
    setAddingSubTaskForId(null);
    setSubTaskTitle('');
    setSubTaskStartDate('');
    setSubTaskDueDate('');
  };

  const handleCreateSubTask = (e: React.FormEvent, taskId: string) => {
    e.preventDefault();
    const cleanedTitle = subTaskTitle.trim();
    if (!cleanedTitle) return;
    const cleanedStart = subTaskStartDate.trim() || undefined;
    let cleanedDue = subTaskDueDate.trim() || undefined;
    if (cleanedStart && cleanedDue && cleanedDue < cleanedStart) {
      cleanedDue = cleanedStart;
    }
    onAddSubTask(taskId, {
      title: cleanedTitle,
      startDate: cleanedStart,
      dueDate: cleanedDue,
      assignee: currentUserName,
    });
    setSubTaskTitle('');
  };

  const openReminderEditor = (task: TaskItem) => {
    setEditingReminderForId(task.id);
    setEditingLabelsForId(null);
    setReminderError(null);
    if (task.reminder && task.reminder.status === 'scheduled') {
      const existingDate = new Date(task.reminder.remindAt);
      setReminderInputLocal(
        Number.isNaN(existingDate.getTime())
          ? getDefaultReminderLocalValue()
          : toDateTimeLocalValue(existingDate)
      );
    } else {
      setReminderInputLocal(getDefaultReminderLocalValue());
    }
  };

  const closeReminderEditor = () => {
    setEditingReminderForId(null);
    setReminderInputLocal('');
    setReminderError(null);
  };

  const applyReminderPreset = (taskId: string, targetDate: Date) => {
    setNowTickMs(Date.now());
    onSetTaskReminder(taskId, targetDate.toISOString());
    closeReminderEditor();
  };

  const handleSaveCustomReminder = (e: React.FormEvent, taskId: string) => {
    e.preventDefault();
    if (!reminderInputLocal) {
      setReminderError('Choose a date and time for this reminder.');
      return;
    }
    const parsed = new Date(reminderInputLocal);
    if (Number.isNaN(parsed.getTime())) {
      setReminderError('Enter a valid date and time.');
      return;
    }
    setNowTickMs(Date.now());
    onSetTaskReminder(taskId, parsed.toISOString());
    closeReminderEditor();
  };

  const handleTaskDragStart = (e: DragEvent<HTMLDivElement>, taskId: string) => {
    const target = e.target as HTMLElement | null;
    if (target && target.closest('input, textarea, select')) {
      e.preventDefault();
      return;
    }
    setDraggedTaskId(taskId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', taskId);
  };

  const handleTaskDragOver = (e: DragEvent<HTMLDivElement>, targetTaskId: string) => {
    if (!draggedTaskId || draggedTaskId === targetTaskId) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    const rect = e.currentTarget.getBoundingClientRect();
    const position: 'before' | 'after' =
      e.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
    setDropTarget((prev) =>
      prev && prev.taskId === targetTaskId && prev.position === position
        ? prev
        : { taskId: targetTaskId, position }
    );
  };

  const handleTaskDrop = (e: DragEvent<HTMLDivElement>, targetTaskId: string) => {
    e.preventDefault();
    const sourceId = draggedTaskId || e.dataTransfer.getData('text/plain');
    if (sourceId && sourceId !== targetTaskId) {
      const rect = e.currentTarget.getBoundingClientRect();
      const position: 'before' | 'after' =
        dropTarget && dropTarget.taskId === targetTaskId
          ? dropTarget.position
          : e.clientY < rect.top + rect.height / 2
            ? 'before'
            : 'after';
      onReorderTask(sourceId, targetTaskId, position);
    }
    setDraggedTaskId(null);
    setDropTarget(null);
  };

  const handleTaskDragEnd = () => {
    setDraggedTaskId(null);
    setDropTarget(null);
  };

  const handleHandleKeyDown = (
    e: KeyboardEvent<HTMLButtonElement>,
    index: number,
    taskId: string
  ) => {
    if (e.key === 'ArrowUp' && index > 0) {
      e.preventDefault();
      const prevTask = filteredTasks[index - 1];
      if (prevTask) {
        onReorderTask(taskId, prevTask.id, 'before');
      }
    } else if (e.key === 'ArrowDown' && index < filteredTasks.length - 1) {
      e.preventDefault();
      const nextTask = filteredTasks[index + 1];
      if (nextTask) {
        onReorderTask(taskId, nextTask.id, 'after');
      }
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-white dark:bg-slate-950">
      <div
        className={`${
          viewMode === 'timeline' ? 'max-w-7xl' : 'max-w-5xl'
        } mx-auto px-6 py-8 space-y-6 transition-all`}
      >
        {/* Header, View Switcher, Category Filter Dropdown & Status Tabs */}
        <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h1 className="text-xl font-semibold text-slate-950 dark:text-white">
              Tasks &amp; Mail Follow-Ups
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
              {openCount} open · {completedCount} completed
              {totalSubTasks > 0 ? ` · ${completedSubTasks}/${totalSubTasks} sub-tasks done` : ''}
              {scheduledReminderCount > 0
                ? ` · ${scheduledReminderCount} reminder${scheduledReminderCount === 1 ? '' : 's'} active`
                : ''}{' '}
              · {viewMode === 'timeline' ? 'Gantt timeline scheduling' : 'Drag tasks to prioritize'} · Synchronized with CalDAV VTODO
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* List / Timeline (Gantt) View Mode Switcher */}
            <div
              className="flex items-center p-0.5 bg-slate-100 dark:bg-slate-900 rounded-md border border-slate-200/70 dark:border-slate-800"
              role="group"
              aria-label="Tasks view mode"
            >
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  viewMode === 'list'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                List
              </button>
              <button
                type="button"
                onClick={() => setViewMode('timeline')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  viewMode === 'timeline'
                    ? 'bg-white dark:bg-slate-800 text-blue-700 dark:text-blue-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <CalendarRange className="w-3.5 h-3.5" />
                Timeline (Gantt)
              </button>
            </div>

            {/* Category Filter Dropdown */}
            <div className="flex items-center gap-1.5">
              <label
                htmlFor="tasks-category-filter"
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap"
              >
                <Filter className="w-3.5 h-3.5" />
                <span>Category</span>
              </label>
              <select
                id="tasks-category-filter"
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                aria-label="Filter tasks by category"
                className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-blue-600 cursor-pointer"
              >
                <option value="all">All Categories ({tasks.length})</option>
                {availableCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat} ({categoryCounts.counts[cat] ?? 0})
                  </option>
                ))}
                {categoryCounts.uncategorized > 0 && (
                  <option value="__uncategorized__">
                    Uncategorized ({categoryCounts.uncategorized})
                  </option>
                )}
              </select>
            </div>

            {/* Segmented Status Filter */}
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
        </div>

        {/* Inline Task Composer */}
        <form
          onSubmit={handleCreate}
          className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 space-y-3"
        >
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_132px_132px_126px_auto] gap-2.5">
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
              value={startDate}
              onChange={(e) => {
                const nextStart = e.target.value;
                setStartDate(nextStart);
                if (dueDate && nextStart && dueDate < nextStart) {
                  setDueDate(nextStart);
                }
              }}
              title="Task start date"
              aria-label="Task start date"
              className="px-2.5 py-2 text-xs font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              title="Task due date"
              aria-label="Task due date"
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
          <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-2.5 items-center">
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional context or acceptance note..."
              className="w-full px-3 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 focus:outline-none focus:border-blue-600"
            />
            <div className="flex items-center gap-1.5">
              <label
                htmlFor="new-task-reminder"
                className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap"
              >
                <Bell className="w-3.5 h-3.5" />
                Remind me:
              </label>
              <input
                id="new-task-reminder"
                type="datetime-local"
                value={newTaskReminderLocal}
                onChange={(e) => setNewTaskReminderLocal(e.target.value)}
                className="px-2 py-1 text-[11px] font-mono rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300"
              />
              {newTaskReminderLocal && (
                <button
                  type="button"
                  onClick={() => setNewTaskReminderLocal('')}
                  className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  aria-label="Clear new task reminder"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Composer Custom Category Label Picker */}
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/80 dark:border-slate-800/80">
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
              <Tag className="w-3.5 h-3.5" />
              Labels:
            </span>
            {availableCategories.map((cat) => {
              const selected = newTaskCategories.includes(cat);
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => toggleNewTaskCategory(cat)}
                  aria-pressed={selected}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-medium transition-colors cursor-pointer ${
                    selected
                      ? getCategoryStyleClasses(cat)
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  {selected && <Check className="w-3 h-3 shrink-0" />}
                  <span>{cat}</span>
                </button>
              );
            })}
            <div className="inline-flex items-center gap-1 ml-auto">
              <input
                type="text"
                value={composerCustomLabel}
                onChange={(e) => setComposerCustomLabel(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddComposerCustomLabel();
                  }
                }}
                placeholder="New custom label..."
                aria-label="New custom category label"
                className="w-36 px-2 py-0.5 text-[11px] rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
              />
              <button
                type="button"
                onClick={handleAddComposerCustomLabel}
                disabled={!composerCustomLabel.trim()}
                className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-45 text-[11px] font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                Add
              </button>
            </div>
          </div>
        </form>

        {/* Timeline (Gantt) Mode or Classic Task List */}
        {viewMode === 'timeline' ? (
          <TaskGanttTimeline
            tasks={filteredTasks}
            collapsedTaskIds={collapsedTaskIds}
            onToggleExpandTask={toggleExpandTask}
            onSetAllCollapsed={handleSetAllCollapsed}
            onToggleTask={onToggleTask}
            onToggleSubTask={onToggleSubTask}
            onUpdateTaskDates={onUpdateTaskDates}
            onUpdateSubTaskDates={onUpdateSubTaskDates}
            onOpenLinkedThread={onOpenLinkedThread}
          />
        ) : (
        <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
          {filteredTasks.length === 0 ? (
            <div className="p-10 text-center space-y-2.5">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {selectedCategory !== 'all'
                  ? `No ${filter === 'all' ? '' : `${filter} `}tasks in "${
                      selectedCategory === '__uncategorized__'
                        ? 'Uncategorized'
                        : selectedCategory
                    }".`
                  : 'No tasks in this view.'}
              </p>
              {selectedCategory !== 'all' && (
                <button
                  type="button"
                  onClick={() => setSelectedCategory('all')}
                  className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 text-xs font-medium text-blue-700 dark:text-blue-400 hover:bg-slate-50 dark:hover:bg-slate-900 cursor-pointer"
                >
                  Show All Categories
                </button>
              )}
            </div>
          ) : (
            filteredTasks.map((task, index) => {
              const subTasks = task.subTasks ?? [];
              const subTotal = subTasks.length;
              const subDone = subTasks.filter((st) => st.completed).length;
              const subProgressPct = subTotal > 0 ? Math.round((subDone / subTotal) * 100) : 0;
              const allSubTasksDone = subTotal > 0 && subDone === subTotal;
              const taskCategories = task.categories ?? [];
              const isAddingSub = addingSubTaskForId === task.id;
              const isEditingReminder = editingReminderForId === task.id;
              const isEditingLabels = editingLabelsForId === task.id;
              const isExpanded = !collapsedTaskIds[task.id] && (subTotal > 0 || isAddingSub);
              const isDragging = draggedTaskId === task.id;
              const isDropBefore =
                dropTarget?.taskId === task.id && dropTarget.position === 'before';
              const isDropAfter =
                dropTarget?.taskId === task.id && dropTarget.position === 'after';

              const hasScheduledReminder =
                !task.completed && task.reminder?.status === 'scheduled';
              const hasTriggeredReminder =
                !task.completed && task.reminder?.status === 'triggered';

              return (
                <div
                  key={task.id}
                  draggable={!isAddingSub && !isEditingReminder && !isEditingLabels}
                  onDragStart={(e) => handleTaskDragStart(e, task.id)}
                  onDragOver={(e) => handleTaskDragOver(e, task.id)}
                  onDragLeave={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                      setDropTarget((prev) => (prev?.taskId === task.id ? null : prev));
                    }
                  }}
                  onDrop={(e) => handleTaskDrop(e, task.id)}
                  onDragEnd={handleTaskDragEnd}
                  className={`relative p-4 transition-colors ${
                    isDragging
                      ? 'opacity-45 bg-blue-50/40 dark:bg-blue-950/20'
                      : hasTriggeredReminder
                        ? 'bg-amber-50/40 dark:bg-amber-950/15'
                        : 'bg-white dark:bg-slate-950 hover:bg-slate-50/50 dark:hover:bg-slate-900/30'
                  }`}
                >
                  {/* Drop Insertion Line Indicator */}
                  {isDropBefore && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-blue-600 dark:bg-blue-400 z-10"
                    >
                      <span className="absolute -top-1 left-2 w-2.5 h-2.5 rounded-full bg-blue-600 dark:bg-blue-400" />
                    </div>
                  )}
                  {isDropAfter && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 bg-blue-600 dark:bg-blue-400 z-10"
                    >
                      <span className="absolute -top-1 left-2 w-2.5 h-2.5 rounded-full bg-blue-600 dark:bg-blue-400" />
                    </div>
                  )}

                  {/* Parent Task Row */}
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      <button
                        type="button"
                        onKeyDown={(e) => handleHandleKeyDown(e, index, task.id)}
                        title="Drag to reorder (or press Arrow Up / Down)"
                        aria-label={`Reorder "${task.title}" — drag or press Arrow Up or Down`}
                        className="mt-0.5 p-0.5 -ml-1 rounded text-slate-300 hover:text-slate-600 dark:text-slate-700 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-grab active:cursor-grabbing transition-colors shrink-0"
                      >
                        <GripVertical className="w-4 h-4" />
                      </button>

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

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start gap-2">
                          {subTotal > 0 && (
                            <button
                              type="button"
                              onClick={() => toggleExpandTask(task.id)}
                              aria-label={
                                isExpanded
                                  ? `Collapse sub-tasks for ${task.title}`
                                  : `Expand sub-tasks for ${task.title}`
                              }
                              aria-expanded={isExpanded}
                              className="mt-0.5 p-0.5 -ml-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
                            >
                              {isExpanded ? (
                                <ChevronDown className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronRight className="w-3.5 h-3.5" />
                              )}
                            </button>
                          )}
                          <div
                            className={`text-sm font-medium ${
                              task.completed
                                ? 'line-through text-slate-400 dark:text-slate-500'
                                : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {task.title}
                          </div>
                        </div>

                        {task.notes && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                            {task.notes}
                          </p>
                        )}

                        {/* Category Labels Row */}
                        {taskCategories.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5 mt-2">
                            {taskCategories.map((cat) => (
                              <span
                                key={cat}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-medium ${getCategoryStyleClasses(
                                  cat
                                )}`}
                              >
                                <button
                                  type="button"
                                  onClick={() => setSelectedCategory(cat)}
                                  title={`Filter by ${cat}`}
                                  className="hover:underline cursor-pointer"
                                >
                                  {cat}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleTaskLabel(task, cat)}
                                  aria-label={`Remove label ${cat} from ${task.title}`}
                                  className="opacity-65 hover:opacity-100 cursor-pointer"
                                >
                                  <X className="w-2.5 h-2.5" />
                                </button>
                              </span>
                            ))}
                          </div>
                        )}

                        {/* Metadata Row */}
                        <div className="flex flex-wrap items-center gap-2 mt-2 text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-mono tabular-nums">
                            {task.startDate ? `${task.startDate} → ${task.dueDate}` : `Due ${task.dueDate}`}
                          </span>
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

                          {hasScheduledReminder && task.reminder && (
                            <>
                              <span aria-hidden="true">·</span>
                              <button
                                type="button"
                                onClick={() => openReminderEditor(task)}
                                className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 dark:text-amber-400 hover:underline cursor-pointer"
                                title="Edit task reminder"
                              >
                                <Bell className="w-3 h-3 shrink-0" />
                                <span className="font-mono tabular-nums">
                                  {formatReminderLabel(task.reminder.remindAt, nowTickMs)}
                                </span>
                              </button>
                            </>
                          )}

                          {hasTriggeredReminder && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                                <BellRing className="w-3 h-3 shrink-0" />
                                Reminder due now
                              </span>
                            </>
                          )}

                          {task.linkedThreadId && task.linkedSubject && (
                            <>
                              <span aria-hidden="true">·</span>
                              <button
                                type="button"
                                onClick={() => onOpenLinkedThread(task.linkedThreadId!)}
                                className="inline-flex items-center gap-0.5 text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                              >
                                <span className="truncate max-w-[240px]">{task.linkedSubject}</span>
                                <ArrowUpRight className="w-3 h-3 shrink-0" />
                              </button>
                            </>
                          )}
                        </div>

                        {/* Automatic Sub-Task Completion Progress Bar on Task Card */}
                        {subTotal > 0 && (
                          <div className="mt-3 max-w-md space-y-1">
                            <div className="flex items-center justify-between gap-2 text-[11px]">
                              <button
                                type="button"
                                onClick={() => toggleExpandTask(task.id)}
                                className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white font-medium cursor-pointer"
                              >
                                <ListChecks
                                  className={`w-3.5 h-3.5 shrink-0 ${
                                    allSubTasksDone
                                      ? 'text-emerald-600 dark:text-emerald-400'
                                      : 'text-blue-600 dark:text-blue-400'
                                  }`}
                                />
                                <span>
                                  Sub-tasks:{' '}
                                  <span className="font-mono tabular-nums">
                                    {subDone}/{subTotal}
                                  </span>{' '}
                                  completed
                                </span>
                              </button>
                              <span
                                className={`font-mono tabular-nums font-semibold ${
                                  allSubTasksDone
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : subProgressPct > 0
                                      ? 'text-blue-700 dark:text-blue-400'
                                      : 'text-slate-500 dark:text-slate-400'
                                }`}
                              >
                                {subProgressPct}%
                              </span>
                            </div>
                            <div
                              role="progressbar"
                              aria-valuenow={subProgressPct}
                              aria-valuemin={0}
                              aria-valuemax={100}
                              aria-label={`Sub-task completion for ${task.title}: ${subProgressPct}%`}
                              className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden"
                            >
                              <div
                                className={`h-full rounded-full transition-all duration-300 ${getProgressWidthClass(
                                  subProgressPct
                                )} ${
                                  allSubTasksDone
                                    ? 'bg-emerald-600 dark:bg-emerald-500'
                                    : 'bg-blue-600 dark:bg-blue-500'
                                }`}
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Parent Actions */}
                    <div className="flex flex-wrap items-center justify-end gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingLabelsForId((prev) => (prev === task.id ? null : task.id));
                          setEditingReminderForId(null);
                          setTaskCustomLabelInput('');
                        }}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border text-[11px] font-medium transition-colors cursor-pointer ${
                          isEditingLabels
                            ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/50 dark:text-blue-300'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700 hover:text-slate-900 dark:hover:text-white'
                        }`}
                        aria-label={`Manage labels for ${task.title}`}
                      >
                        <Tag className="w-3 h-3" />
                        <span>Labels</span>
                      </button>
                      {!task.completed && (
                        <button
                          type="button"
                          onClick={() =>
                            isEditingReminder ? closeReminderEditor() : openReminderEditor(task)
                          }
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border text-[11px] font-medium transition-colors cursor-pointer ${
                            isEditingReminder || hasScheduledReminder || hasTriggeredReminder
                              ? 'border-amber-400 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700 hover:text-slate-900 dark:hover:text-white'
                          }`}
                          aria-label={`Set reminder for ${task.title}`}
                        >
                          {hasTriggeredReminder ? (
                            <BellRing className="w-3 h-3" />
                          ) : (
                            <Bell className="w-3 h-3" />
                          )}
                          <span>
                            {hasScheduledReminder
                              ? 'Edit Reminder'
                              : hasTriggeredReminder
                                ? 'Due Now'
                                : 'Remind Me'}
                          </span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          isAddingSub ? closeSubTaskComposer() : openSubTaskComposer(task)
                        }
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border text-[11px] font-medium transition-colors cursor-pointer ${
                          isAddingSub
                            ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/50 dark:text-blue-300'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700 hover:text-slate-900 dark:hover:text-white'
                        }`}
                        aria-label={`Add sub-task to ${task.title}`}
                      >
                        <Plus className="w-3 h-3" />
                        <span>Sub-task</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteTask(task.id)}
                        className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded shrink-0 cursor-pointer"
                        aria-label={`Delete ${task.title}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Inline Category / Custom Label Editor Panel */}
                  {isEditingLabels && (
                    <div className="mt-3 ml-12 p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/80 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
                          <Tag className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                          <span>Assign Category Labels</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setEditingLabelsForId(null)}
                          className="p-0.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                          aria-label="Close labels panel"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {availableCategories.map((cat) => {
                          const active = taskCategories.some(
                            (c) => c.toLowerCase() === cat.toLowerCase()
                          );
                          return (
                            <button
                              key={cat}
                              type="button"
                              onClick={() => handleToggleTaskLabel(task, cat)}
                              aria-pressed={active}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border text-[11px] font-medium transition-colors cursor-pointer ${
                                active
                                  ? getCategoryStyleClasses(cat)
                                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
                              }`}
                            >
                              {active && <Check className="w-3 h-3 shrink-0" />}
                              <span>{cat}</span>
                            </button>
                          );
                        })}
                      </div>

                      <form
                        onSubmit={(e) => handleAddCustomLabelToTask(e, task)}
                        className="flex items-center gap-2 pt-2 border-t border-slate-200/80 dark:border-slate-800"
                      >
                        <input
                          type="text"
                          value={taskCustomLabelInput}
                          onChange={(e) => setTaskCustomLabelInput(e.target.value)}
                          placeholder="Create custom label (e.g. Q4 Launch, Client)..."
                          className="flex-1 min-w-0 px-2.5 py-1 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                        />
                        <button
                          type="submit"
                          disabled={!taskCustomLabelInput.trim()}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded bg-blue-700 hover:bg-blue-800 disabled:opacity-45 text-white text-[11px] font-semibold whitespace-nowrap cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          Create &amp; Apply
                        </button>
                      </form>
                    </div>
                  )}

                  {/* Inline Triggered Reminder Quick Action Bar */}
                  {hasTriggeredReminder && !isEditingReminder && (
                    <div className="mt-3 ml-12 flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-md border border-amber-300/80 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-xs text-amber-900 dark:text-amber-200">
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <BellRing className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                        Task reminder triggered — ready to complete?
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            applyReminderPreset(task.id, new Date(Date.now() + 15 * 60 * 1000))
                          }
                          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 text-[11px] font-medium text-amber-900 dark:text-amber-200 hover:bg-amber-100/60 dark:hover:bg-amber-950 cursor-pointer"
                        >
                          <Clock className="w-3 h-3" />
                          Snooze 15m
                        </button>
                        <button
                          type="button"
                          onClick={() => onDismissTaskReminder(task.id)}
                          className="text-[11px] font-medium text-amber-800 dark:text-amber-300 hover:underline cursor-pointer"
                        >
                          Dismiss
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Inline 'Remind Me' Scheduler Panel */}
                  {isEditingReminder && (
                    <div className="mt-3 ml-12 p-3 rounded-lg border border-amber-200 dark:border-amber-900/70 bg-amber-50/50 dark:bg-slate-900/80 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
                          <Bell className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                          <span>Schedule Task Reminder</span>
                        </div>
                        <button
                          type="button"
                          onClick={closeReminderEditor}
                          className="p-0.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                          aria-label="Close reminder panel"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {/* Quick Presets */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            applyReminderPreset(task.id, new Date(Date.now() + 60 * 1000))
                          }
                          className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 hover:border-amber-500 text-[11px] font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                        >
                          In 1 min
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            applyReminderPreset(task.id, new Date(Date.now() + 15 * 60 * 1000))
                          }
                          className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 hover:border-amber-500 text-[11px] font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                        >
                          In 15 min
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            applyReminderPreset(task.id, new Date(Date.now() + 60 * 60 * 1000))
                          }
                          className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 hover:border-amber-500 text-[11px] font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                        >
                          In 1 hour
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const tomorrow = new Date();
                            tomorrow.setDate(tomorrow.getDate() + 1);
                            tomorrow.setHours(9, 0, 0, 0);
                            applyReminderPreset(task.id, tomorrow);
                          }}
                          className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 hover:border-amber-500 text-[11px] font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                        >
                          Tomorrow 9:00 AM
                        </button>
                      </div>

                      {/* Custom Date & Time Picker */}
                      <form
                        onSubmit={(e) => handleSaveCustomReminder(e, task.id)}
                        className="flex flex-wrap items-center gap-2 pt-1 border-t border-amber-200/70 dark:border-slate-800"
                      >
                        <label
                          htmlFor={`reminder-datetime-${task.id}`}
                          className="text-[11px] font-medium text-slate-600 dark:text-slate-300"
                        >
                          Custom time:
                        </label>
                        <input
                          id={`reminder-datetime-${task.id}`}
                          type="datetime-local"
                          required
                          value={reminderInputLocal}
                          onChange={(e) => {
                            setReminderInputLocal(e.target.value);
                            setReminderError(null);
                          }}
                          className="px-2.5 py-1 text-xs font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                        />
                        <button
                          type="submit"
                          className="inline-flex items-center gap-1 px-3 py-1 rounded bg-blue-700 hover:bg-blue-800 text-white text-[11px] font-semibold cursor-pointer"
                        >
                          <Bell className="w-3 h-3" />
                          Save Reminder
                        </button>
                        {task.reminder && (
                          <button
                            type="button"
                            onClick={() => {
                              onSetTaskReminder(task.id, null);
                              closeReminderEditor();
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                          >
                            <BellOff className="w-3 h-3" />
                            Clear
                          </button>
                        )}
                      </form>
                      {reminderError && (
                        <div className="text-[11px] text-red-600 dark:text-red-400">
                          {reminderError}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Nested Sub-Tasks Checklist & Inline Composer */}
                  {isExpanded && (
                    <div className="mt-3 ml-12 pl-4 border-l-2 border-slate-200 dark:border-slate-800 space-y-2">
                      {subTasks.length > 0 && (
                        <ul className="space-y-1.5" aria-label={`Sub-tasks for ${task.title}`}>
                          {subTasks.map((subTask) => (
                            <li
                              key={subTask.id}
                              className="group flex items-start justify-between gap-3 py-1.5 px-2.5 rounded-md bg-slate-50/80 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-800/80"
                            >
                              <div className="flex items-start gap-2.5 min-w-0 flex-1">
                                <button
                                  type="button"
                                  onClick={() => onToggleSubTask(task.id, subTask.id)}
                                  aria-label={
                                    subTask.completed
                                      ? `Mark sub-task "${subTask.title}" incomplete`
                                      : `Mark sub-task "${subTask.title}" complete`
                                  }
                                  className={`mt-0.5 h-4 w-4 rounded border flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                                    subTask.completed
                                      ? 'bg-emerald-600 border-emerald-600 text-white'
                                      : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 hover:border-blue-600'
                                  }`}
                                >
                                  {subTask.completed && <Check className="w-2.5 h-2.5" />}
                                </button>
                                <div className="min-w-0 flex-1">
                                  <div
                                    className={`text-xs leading-snug ${
                                      subTask.completed
                                        ? 'line-through text-slate-400 dark:text-slate-500'
                                        : 'text-slate-800 dark:text-slate-200'
                                    }`}
                                  >
                                    {subTask.title}
                                  </div>
                                  {(subTask.startDate || subTask.dueDate || subTask.assignee) && (
                                    <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                                      {(subTask.startDate || subTask.dueDate) && (
                                        <span className="font-mono tabular-nums">
                                          {subTask.startDate && subTask.dueDate
                                            ? `${subTask.startDate} → ${subTask.dueDate}`
                                            : subTask.dueDate
                                              ? `Due ${subTask.dueDate}`
                                              : `Start ${subTask.startDate}`}
                                        </span>
                                      )}
                                      {(subTask.startDate || subTask.dueDate) && subTask.assignee && (
                                        <span aria-hidden="true">·</span>
                                      )}
                                      {subTask.assignee && <span>{subTask.assignee}</span>}
                                    </div>
                                  )}
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={() => onDeleteSubTask(task.id, subTask.id)}
                                className="p-1 text-slate-400 hover:text-red-600 dark:hover:text-red-400 opacity-70 group-hover:opacity-100 rounded transition-colors shrink-0 cursor-pointer"
                                aria-label={`Delete sub-task ${subTask.title}`}
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}

                      {/* Prompt to complete parent task when all sub-tasks are checked off */}
                      {allSubTasksDone && !task.completed && (
                        <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-900/60 text-[11px] text-emerald-800 dark:text-emerald-200">
                          <span className="inline-flex items-center gap-1.5 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                            All {subTotal} checklist items completed
                          </span>
                          <button
                            type="button"
                            onClick={() => onToggleTask(task.id)}
                            className="font-semibold text-emerald-700 dark:text-emerald-300 hover:underline cursor-pointer"
                          >
                            Mark parent task done
                          </button>
                        </div>
                      )}

                      {/* Inline Add Sub-Task Composer */}
                      {isAddingSub && (
                        <form
                          onSubmit={(e) => handleCreateSubTask(e, task.id)}
                          className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1"
                        >
                          <div className="flex items-center gap-2 flex-1 min-w-0">
                            <CornerDownRight className="w-3.5 h-3.5 text-slate-400 shrink-0 hidden sm:block" />
                            <input
                              type="text"
                              autoFocus
                              required
                              value={subTaskTitle}
                              onChange={(e) => setSubTaskTitle(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Escape') {
                                  closeSubTaskComposer();
                                }
                              }}
                              placeholder="Add a nested checklist step..."
                              className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                            />
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            <input
                              type="date"
                              value={subTaskStartDate}
                              onChange={(e) => setSubTaskStartDate(e.target.value)}
                              title="Sub-task start date"
                              aria-label="Sub-task start date"
                              className="px-2 py-1.5 text-[11px] font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                            />
                            <input
                              type="date"
                              value={subTaskDueDate}
                              onChange={(e) => setSubTaskDueDate(e.target.value)}
                              title="Sub-task due date"
                              aria-label="Sub-task due date"
                              className="px-2 py-1.5 text-[11px] font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                            />
                            <button
                              type="submit"
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-blue-700 hover:bg-blue-800 text-white text-[11px] font-semibold whitespace-nowrap cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                              Add
                            </button>
                            <button
                              type="button"
                              onClick={closeSubTaskComposer}
                              className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              Done
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
        )}
      </div>
    </div>
  );
}
