import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CornerDownRight,
  Crosshair,
  X,
} from 'lucide-react';
import { SubTaskItem, TaskItem } from '../types';

interface TaskGanttTimelineProps {
  tasks: TaskItem[];
  collapsedTaskIds: Record<string, boolean>;
  onToggleExpandTask: (taskId: string) => void;
  onSetAllCollapsed: (collapsed: boolean) => void;
  onToggleTask: (taskId: string) => void;
  onToggleSubTask: (taskId: string, subTaskId: string) => void;
  onUpdateTaskDates: (taskId: string, startDate: string, dueDate: string) => void;
  onUpdateSubTaskDates: (
    taskId: string,
    subTaskId: string,
    startDate: string,
    dueDate: string
  ) => void;
  onOpenLinkedThread: (threadId: string) => void;
}

type TimelineScale = 'day' | 'week';

interface SelectedBarItem {
  kind: 'task' | 'subtask';
  taskId: string;
  subTaskId?: string;
}

interface TimelineRow {
  key: string;
  kind: 'task' | 'subtask';
  task: TaskItem;
  subTask?: SubTaskItem;
  startDate: string;
  dueDate: string;
  startIdx: number;
  endIdx: number;
  durationDays: number;
  progressPct: number;
  completed: boolean;
  isOverdue: boolean;
  rowHeight: number;
  yTop: number;
  parentStartIdx?: number;
  parentCenterY?: number;
}

const HEADER_HEIGHT = 48;
const PARENT_ROW_HEIGHT = 44;
const SUBTASK_ROW_HEIGHT = 36;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

function parseIsoDateUtc(dateStr?: string): Date | null {
  if (!dateStr) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const d = new Date(Date.UTC(year, month, day));
  return Number.isNaN(d.getTime()) ? null : d;
}

function formatUtcIsoDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

function addDaysUtc(date: Date, days: number): Date {
  return new Date(date.getTime() + days * MS_PER_DAY);
}

function diffDaysUtc(from: Date, to: Date): number {
  return Math.round((to.getTime() - from.getTime()) / MS_PER_DAY);
}

function getTodayIso(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function formatShortDate(iso: string): string {
  const d = parseIsoDateUtc(iso);
  if (!d) return iso;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

function resolveTaskRange(task: TaskItem, todayDate: Date): { start: Date; end: Date } {
  const parsedDue = parseIsoDateUtc(task.dueDate) ?? addDaysUtc(todayDate, 2);
  let parsedStart = parseIsoDateUtc(task.startDate);

  if (!parsedStart) {
    const subStarts = (task.subTasks ?? [])
      .map((st) => parseIsoDateUtc(st.startDate) ?? parseIsoDateUtc(st.dueDate))
      .filter((d): d is Date => Boolean(d));
    if (subStarts.length > 0) {
      const earliestSub = new Date(Math.min(...subStarts.map((d) => d.getTime())));
      parsedStart = earliestSub.getTime() <= parsedDue.getTime() ? earliestSub : addDaysUtc(parsedDue, -2);
    } else {
      parsedStart = addDaysUtc(parsedDue, -2);
    }
  }

  const end = parsedDue.getTime() < parsedStart.getTime() ? parsedStart : parsedDue;
  return { start: parsedStart, end };
}

function resolveSubTaskRange(
  subTask: SubTaskItem,
  parentStart: Date,
  parentEnd: Date
): { start: Date; end: Date } {
  const parsedDue = parseIsoDateUtc(subTask.dueDate) ?? parentEnd;
  const parsedStart =
    parseIsoDateUtc(subTask.startDate) ??
    (parsedDue.getTime() > parentStart.getTime()
      ? addDaysUtc(parsedDue, -1)
      : parentStart);

  const end = parsedDue.getTime() < parsedStart.getTime() ? parsedStart : parsedDue;
  return { start: parsedStart, end };
}

export function TaskGanttTimeline({
  tasks,
  collapsedTaskIds,
  onToggleExpandTask,
  onSetAllCollapsed,
  onToggleTask,
  onToggleSubTask,
  onUpdateTaskDates,
  onUpdateSubTaskDates,
  onOpenLinkedThread,
}: TaskGanttTimelineProps) {
  const [scale, setScale] = useState<TimelineScale>('day');
  const [selectedBar, setSelectedBar] = useState<SelectedBarItem | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  const todayIso = useMemo(() => getTodayIso(), []);
  const todayDate = useMemo(
    () => parseIsoDateUtc(todayIso) ?? new Date(Date.UTC(2026, 10, 28)),
    [todayIso]
  );

  const colWidth = scale === 'day' ? 46 : 24;

  const { days, rangeStart, todayIdx, rows, totalHeight } = useMemo(() => {
    let minMs = addDaysUtc(todayDate, -3).getTime();
    let maxMs = addDaysUtc(todayDate, 10).getTime();

    const resolvedMap = new Map<
      string,
      {
        start: Date;
        end: Date;
        subRanges: Map<string, { start: Date; end: Date }>;
      }
    >();

    for (const task of tasks) {
      const parentRange = resolveTaskRange(task, todayDate);
      minMs = Math.min(minMs, parentRange.start.getTime());
      maxMs = Math.max(maxMs, parentRange.end.getTime());

      const subRanges = new Map<string, { start: Date; end: Date }>();
      for (const st of task.subTasks ?? []) {
        const sr = resolveSubTaskRange(st, parentRange.start, parentRange.end);
        subRanges.set(st.id, sr);
        minMs = Math.min(minMs, sr.start.getTime());
        maxMs = Math.max(maxMs, sr.end.getTime());
      }
      resolvedMap.set(task.id, { ...parentRange, subRanges });
    }

    const paddedStart = addDaysUtc(new Date(minMs), -2);
    const paddedEnd = addDaysUtc(new Date(maxMs), 3);
    const totalDaysCount = Math.max(14, diffDaysUtc(paddedStart, paddedEnd) + 1);

    const dayList: Array<{
      date: Date;
      iso: string;
      dayNum: number;
      weekdayShort: string;
      monthShort: string;
      isWeekend: boolean;
      isToday: boolean;
      isMonthStart: boolean;
      isMonday: boolean;
    }> = [];

    for (let i = 0; i < totalDaysCount; i += 1) {
      const d = addDaysUtc(paddedStart, i);
      const iso = formatUtcIsoDate(d);
      const dow = d.getUTCDay();
      dayList.push({
        date: d,
        iso,
        dayNum: d.getUTCDate(),
        weekdayShort: d.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }),
        monthShort: d.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' }),
        isWeekend: dow === 0 || dow === 6,
        isToday: iso === todayIso,
        isMonthStart: i === 0 || d.getUTCDate() === 1,
        isMonday: dow === 1,
      });
    }

    const computedRows: TimelineRow[] = [];
    let currentY = HEADER_HEIGHT;

    for (const task of tasks) {
      const info = resolvedMap.get(task.id);
      if (!info) continue;
      const startIdx = diffDaysUtc(paddedStart, info.start);
      const endIdx = diffDaysUtc(paddedStart, info.end);
      const durationDays = Math.max(1, endIdx - startIdx + 1);
      const subTasks = task.subTasks ?? [];
      const subDone = subTasks.filter((s) => s.completed).length;
      const progressPct = task.completed
        ? 100
        : subTasks.length > 0
          ? Math.round((subDone / subTasks.length) * 100)
          : 0;
      const isOverdue = !task.completed && info.end.getTime() < todayDate.getTime();
      const parentCenterY = currentY + PARENT_ROW_HEIGHT / 2;

      computedRows.push({
        key: task.id,
        kind: 'task',
        task,
        startDate: formatUtcIsoDate(info.start),
        dueDate: formatUtcIsoDate(info.end),
        startIdx,
        endIdx,
        durationDays,
        progressPct,
        completed: task.completed,
        isOverdue,
        rowHeight: PARENT_ROW_HEIGHT,
        yTop: currentY,
      });
      currentY += PARENT_ROW_HEIGHT;

      if (subTasks.length > 0 && !collapsedTaskIds[task.id]) {
        for (const st of subTasks) {
          const sr = info.subRanges.get(st.id) ?? { start: info.start, end: info.end };
          const subStartIdx = diffDaysUtc(paddedStart, sr.start);
          const subEndIdx = diffDaysUtc(paddedStart, sr.end);
          const subDuration = Math.max(1, subEndIdx - subStartIdx + 1);
          const subOverdue = !st.completed && sr.end.getTime() < todayDate.getTime();

          computedRows.push({
            key: `${task.id}:${st.id}`,
            kind: 'subtask',
            task,
            subTask: st,
            startDate: formatUtcIsoDate(sr.start),
            dueDate: formatUtcIsoDate(sr.end),
            startIdx: subStartIdx,
            endIdx: subEndIdx,
            durationDays: subDuration,
            progressPct: st.completed ? 100 : 0,
            completed: st.completed,
            isOverdue: subOverdue,
            rowHeight: SUBTASK_ROW_HEIGHT,
            yTop: currentY,
            parentStartIdx: startIdx,
            parentCenterY,
          });
          currentY += SUBTASK_ROW_HEIGHT;
        }
      }
    }

    return {
      days: dayList,
      rangeStart: paddedStart,
      todayIdx: diffDaysUtc(paddedStart, todayDate),
      rows: computedRows,
      totalHeight: Math.max(HEADER_HEIGHT + 80, currentY),
    };
  }, [tasks, collapsedTaskIds, todayDate, todayIso]);

  const timelineWidth = Math.max(560, days.length * colWidth);

  const scrollToToday = () => {
    const el = scrollContainerRef.current;
    if (!el || todayIdx < 0) return;
    const targetX = Math.max(0, todayIdx * colWidth - el.clientWidth / 3);
    el.scrollTo({ left: targetX, behavior: 'smooth' });
  };

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el || todayIdx < 0) return;
    const targetX = Math.max(0, todayIdx * colWidth - 160);
    el.scrollLeft = targetX;
  }, [scale, todayIdx, colWidth]);

  const selectedRow = useMemo(() => {
    if (!selectedBar) return null;
    if (selectedBar.kind === 'task') {
      return rows.find((r) => r.kind === 'task' && r.task.id === selectedBar.taskId) ?? null;
    }
    return (
      rows.find(
        (r) =>
          r.kind === 'subtask' &&
          r.task.id === selectedBar.taskId &&
          r.subTask?.id === selectedBar.subTaskId
      ) ?? null
    );
  }, [selectedBar, rows]);

  const handleShiftSelectedDates = (deltaDays: number) => {
    if (!selectedRow) return;
    const startD = parseIsoDateUtc(selectedRow.startDate);
    const endD = parseIsoDateUtc(selectedRow.dueDate);
    if (!startD || !endD) return;
    const nextStart = formatUtcIsoDate(addDaysUtc(startD, deltaDays));
    const nextDue = formatUtcIsoDate(addDaysUtc(endD, deltaDays));

    if (selectedRow.kind === 'task') {
      onUpdateTaskDates(selectedRow.task.id, nextStart, nextDue);
    } else if (selectedRow.subTask) {
      onUpdateSubTaskDates(selectedRow.task.id, selectedRow.subTask.id, nextStart, nextDue);
    }
  };

  const handleDateChange = (field: 'start' | 'due', value: string) => {
    if (!selectedRow || !value) return;
    let nextStart = field === 'start' ? value : selectedRow.startDate;
    let nextDue = field === 'due' ? value : selectedRow.dueDate;

    const startD = parseIsoDateUtc(nextStart);
    const dueD = parseIsoDateUtc(nextDue);
    if (startD && dueD && dueD.getTime() < startD.getTime()) {
      if (field === 'start') {
        nextDue = nextStart;
      } else {
        nextStart = nextDue;
      }
    }

    if (selectedRow.kind === 'task') {
      onUpdateTaskDates(selectedRow.task.id, nextStart, nextDue);
    } else if (selectedRow.subTask) {
      onUpdateSubTaskDates(selectedRow.task.id, selectedRow.subTask.id, nextStart, nextDue);
    }
  };

  const hasAnySubTasks = tasks.some((t) => (t.subTasks?.length ?? 0) > 0);
  const allCollapsed =
    hasAnySubTasks &&
    tasks.filter((t) => (t.subTasks?.length ?? 0) > 0).every((t) => Boolean(collapsedTaskIds[t.id]));

  if (tasks.length === 0) {
    return (
      <div className="p-10 text-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-sm text-slate-500 dark:text-slate-400">
        No tasks match the current filter to display on the timeline.
      </div>
    );
  }

  // Group days by month for top header spans
  const monthSpans: Array<{ label: string; startIdx: number; count: number }> = [];
  days.forEach((d, idx) => {
    const label = `${d.monthShort} ${d.date.getUTCFullYear()}`;
    const last = monthSpans[monthSpans.length - 1];
    if (last && last.label === label) {
      last.count += 1;
    } else {
      monthSpans.push({ label, startIdx: idx, count: 1 });
    }
  });

  const todayLineX =
    todayIdx >= 0 && todayIdx < days.length ? todayIdx * colWidth + colWidth / 2 : -1;

  return (
    <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 overflow-hidden">
      {/* Gantt Controls & Legend Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60">
        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex items-center p-0.5 rounded-md bg-slate-200/70 dark:bg-slate-800"
            role="group"
            aria-label="Timeline zoom scale"
          >
            <button
              type="button"
              onClick={() => setScale('day')}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                scale === 'day'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Day View
            </button>
            <button
              type="button"
              onClick={() => setScale('week')}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                scale === 'week'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Compact / Week
            </button>
          </div>

          <button
            type="button"
            onClick={scrollToToday}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
          >
            <Crosshair className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            Today ({formatShortDate(todayIso)})
          </button>

          {hasAnySubTasks && (
            <button
              type="button"
              onClick={() => onSetAllCollapsed(!allCollapsed)}
              className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
            >
              {allCollapsed ? 'Expand Sub-tasks' : 'Collapse Sub-tasks'}
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-2 rounded-xs bg-blue-600 dark:bg-blue-500" />
            Parent Task
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-2 rounded-xs bg-sky-500/80 dark:bg-sky-400/80" />
            Sub-task
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-2 rounded-xs bg-emerald-600 dark:bg-emerald-500" />
            Completed
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-2 rounded-xs bg-rose-500" />
            Overdue
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-0.5 h-3 bg-blue-600 dark:bg-blue-400" />
            Today
          </span>
        </div>
      </div>

      {/* Interactive Schedule Editor Bar (for selected task or sub-task) */}
      {selectedRow ? (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 border-b border-blue-200/80 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/30 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <Calendar className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0" />
            <span className="font-semibold text-slate-900 dark:text-slate-100 truncate max-w-[300px]">
              {selectedRow.kind === 'subtask' ? selectedRow.subTask?.title : selectedRow.task.title}
            </span>
            <span className="text-[11px] font-mono tabular-nums text-blue-700 dark:text-blue-300 shrink-0">
              ({selectedRow.durationDays}d)
            </span>
            {selectedRow.kind === 'task' && selectedRow.task.linkedThreadId && (
              <button
                type="button"
                onClick={() => onOpenLinkedThread(selectedRow.task.linkedThreadId!)}
                className="inline-flex items-center gap-0.5 text-[11px] font-medium text-blue-700 dark:text-blue-400 hover:underline shrink-0 cursor-pointer"
              >
                Open Email
                <ArrowUpRight className="w-3 h-3" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
              <span>Start:</span>
              <input
                type="date"
                value={selectedRow.startDate}
                onChange={(e) => handleDateChange('start', e.target.value)}
                aria-label="Edit start date"
                className="px-2 py-1 text-[11px] font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
              <span>Due:</span>
              <input
                type="date"
                value={selectedRow.dueDate}
                onChange={(e) => handleDateChange('due', e.target.value)}
                aria-label="Edit due date"
                className="px-2 py-1 text-[11px] font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </label>
            <div className="inline-flex items-center rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden">
              <button
                type="button"
                onClick={() => handleShiftSelectedDates(-1)}
                title="Shift schedule earlier by 1 day"
                className="inline-flex items-center px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ChevronLeft className="w-3 h-3" />
                1d
              </button>
              <button
                type="button"
                onClick={() => handleShiftSelectedDates(1)}
                title="Shift schedule later by 1 day"
                className="inline-flex items-center px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 border-l border-slate-200 dark:border-slate-700 cursor-pointer"
              >
                1d
                <ChevronRight className="w-3 h-3" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => setSelectedBar(null)}
              className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              aria-label="Close schedule editor"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ) : (
        <div className="px-4 py-1.5 border-b border-slate-100 dark:border-slate-800/80 bg-white dark:bg-slate-950 text-[11px] text-slate-500 dark:text-slate-400">
          Click any task or sub-task bar on the timeline to edit its start and due dates or shift its schedule.
        </div>
      )}

      {/* Split Gantt Body: Sticky Left Hierarchy + Scrollable Right SVG Timeline */}
      <div className="flex min-w-0">
        {/* Left Task & Sub-Task Hierarchy Column */}
        <div className="w-[260px] sm:w-[320px] shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
          <div className="h-12 px-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            <span>Task / Sub-task</span>
            <span>Span</span>
          </div>

          {rows.map((row) => {
            const isSelected =
              selectedBar &&
              selectedBar.kind === row.kind &&
              selectedBar.taskId === row.task.id &&
              (row.kind === 'task' || selectedBar.subTaskId === row.subTask?.id);

            if (row.kind === 'task') {
              const subCount = row.task.subTasks?.length ?? 0;
              const isExpanded = subCount > 0 && !collapsedTaskIds[row.task.id];
              return (
                <div
                  key={row.key}
                  onClick={() => setSelectedBar({ kind: 'task', taskId: row.task.id })}
                  className={`h-11 px-3 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-blue-50/70 dark:bg-blue-950/35'
                      : 'hover:bg-slate-50/70 dark:hover:bg-slate-900/40'
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0 flex-1">
                    {subCount > 0 ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleExpandTask(row.task.id);
                        }}
                        aria-label={isExpanded ? 'Collapse sub-tasks' : 'Expand sub-tasks'}
                        className="p-0.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer shrink-0"
                      >
                        {isExpanded ? (
                          <ChevronDown className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronRight className="w-3.5 h-3.5" />
                        )}
                      </button>
                    ) : (
                      <span className="w-4 shrink-0" />
                    )}

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleTask(row.task.id);
                      }}
                      aria-label={row.completed ? 'Mark task incomplete' : 'Mark task complete'}
                      className={`h-4 w-4 rounded border flex items-center justify-center shrink-0 cursor-pointer ${
                        row.completed
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'border-slate-300 dark:border-slate-600 hover:border-blue-600'
                      }`}
                    >
                      {row.completed && <Check className="w-2.5 h-2.5" />}
                    </button>

                    <div className="min-w-0 flex-1">
                      <div
                        className={`text-xs font-medium truncate ${
                          row.completed
                            ? 'line-through text-slate-400 dark:text-slate-500'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                        title={row.task.title}
                      >
                        {row.task.title}
                      </div>
                      <div className="text-[10px] font-mono tabular-nums text-slate-400 dark:text-slate-500 truncate">
                        {formatShortDate(row.startDate)} → {formatShortDate(row.dueDate)}
                        {subCount > 0 ? ` · ${row.progressPct}%` : ''}
                      </div>
                    </div>
                  </div>

                  <span
                    className={`text-[10px] font-mono tabular-nums shrink-0 px-1.5 py-0.5 rounded ${
                      row.isOverdue
                        ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 font-semibold'
                        : 'text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800/80'
                    }`}
                  >
                    {row.durationDays}d
                  </span>
                </div>
              );
            }

            // Sub-task row
            const st = row.subTask!;
            return (
              <div
                key={row.key}
                onClick={() =>
                  setSelectedBar({ kind: 'subtask', taskId: row.task.id, subTaskId: st.id })
                }
                className={`h-9 pl-8 pr-3 border-b border-slate-100/80 dark:border-slate-800/60 flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-blue-50/60 dark:bg-blue-950/30'
                    : 'bg-slate-50/40 dark:bg-slate-900/20 hover:bg-slate-50 dark:hover:bg-slate-900/40'
                }`}
              >
                <div className="flex items-center gap-1.5 min-w-0 flex-1">
                  <CornerDownRight className="w-3 h-3 text-slate-400 shrink-0" />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleSubTask(row.task.id, st.id);
                    }}
                    aria-label={st.completed ? 'Mark sub-task incomplete' : 'Mark sub-task complete'}
                    className={`h-3.5 w-3.5 rounded border flex items-center justify-center shrink-0 cursor-pointer ${
                      st.completed
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 hover:border-blue-600'
                    }`}
                  >
                    {st.completed && <Check className="w-2.5 h-2.5" />}
                  </button>
                  <span
                    className={`text-[11px] truncate ${
                      st.completed
                        ? 'line-through text-slate-400 dark:text-slate-500'
                        : 'text-slate-700 dark:text-slate-300'
                    }`}
                    title={st.title}
                  >
                    {st.title}
                  </span>
                </div>
                <span className="text-[10px] font-mono tabular-nums text-slate-400 dark:text-slate-500 shrink-0">
                  {row.durationDays}d
                </span>
              </div>
            );
          })}
        </div>

        {/* Right Horizontally Scrollable SVG Timeline Chart */}
        <div
          ref={scrollContainerRef}
          className="flex-1 min-w-0 overflow-x-auto bg-white dark:bg-slate-950"
        >
          <svg
            width={timelineWidth}
            height={totalHeight}
            className="block select-none"
            role="img"
            aria-label={`Project timeline Gantt chart from ${formatUtcIsoDate(rangeStart)} across ${days.length} days`}
          >
            {/* Header Background */}
            <rect
              x={0}
              y={0}
              width={timelineWidth}
              height={HEADER_HEIGHT}
              className="fill-slate-50 dark:fill-slate-900"
            />
            <line
              x1={0}
              y1={22}
              x2={timelineWidth}
              y2={22}
              className="stroke-slate-200 dark:stroke-slate-800"
              strokeWidth={1}
            />
            <line
              x1={0}
              y1={HEADER_HEIGHT}
              x2={timelineWidth}
              y2={HEADER_HEIGHT}
              className="stroke-slate-200 dark:stroke-slate-800"
              strokeWidth={1}
            />

            {/* Day Columns, Weekend Shading & Header Labels */}
            {days.map((d, idx) => {
              const x = idx * colWidth;
              return (
                <g key={d.iso}>
                  {d.isWeekend && (
                    <rect
                      x={x}
                      y={HEADER_HEIGHT}
                      width={colWidth}
                      height={totalHeight - HEADER_HEIGHT}
                      className="fill-slate-100/60 dark:fill-slate-900/50"
                    />
                  )}
                  {d.isToday && (
                    <rect
                      x={x}
                      y={22}
                      width={colWidth}
                      height={HEADER_HEIGHT - 22}
                      className="fill-blue-100/80 dark:fill-blue-950/80"
                    />
                  )}
                  <line
                    x1={x}
                    y1={22}
                    x2={x}
                    y2={totalHeight}
                    className="stroke-slate-100 dark:stroke-slate-800/70"
                    strokeWidth={1}
                  />
                  {(scale === 'day' || d.isMonday || d.isToday) && (
                    <text
                      x={x + colWidth / 2}
                      y={39}
                      textAnchor="middle"
                      className={`text-[10px] font-mono ${
                        d.isToday
                          ? 'fill-blue-700 dark:fill-blue-300 font-bold'
                          : d.isWeekend
                            ? 'fill-slate-400 dark:fill-slate-500'
                            : 'fill-slate-600 dark:fill-slate-300'
                      }`}
                    >
                      {scale === 'day' ? `${d.weekdayShort.slice(0, 2)} ${d.dayNum}` : `${d.dayNum}`}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Month Labels */}
            {monthSpans.map((span) => (
              <g key={`${span.label}-${span.startIdx}`}>
                <line
                  x1={span.startIdx * colWidth}
                  y1={0}
                  x2={span.startIdx * colWidth}
                  y2={22}
                  className="stroke-slate-200 dark:stroke-slate-800"
                  strokeWidth={1}
                />
                <text
                  x={span.startIdx * colWidth + 8}
                  y={15}
                  className="text-[11px] font-semibold fill-slate-700 dark:fill-slate-200"
                >
                  {span.label}
                </text>
              </g>
            ))}

            {/* Horizontal Row Separators & Selected Row Highlight */}
            {rows.map((row) => {
              const isSelected =
                selectedBar &&
                selectedBar.kind === row.kind &&
                selectedBar.taskId === row.task.id &&
                (row.kind === 'task' || selectedBar.subTaskId === row.subTask?.id);
              return (
                <g key={`bg-${row.key}`}>
                  {isSelected && (
                    <rect
                      x={0}
                      y={row.yTop}
                      width={timelineWidth}
                      height={row.rowHeight}
                      className="fill-blue-50/50 dark:fill-blue-950/25"
                    />
                  )}
                  <line
                    x1={0}
                    y1={row.yTop + row.rowHeight}
                    x2={timelineWidth}
                    y2={row.yTop + row.rowHeight}
                    className="stroke-slate-100 dark:stroke-slate-800/70"
                    strokeWidth={1}
                  />
                </g>
              );
            })}

            {/* Today Vertical Reference Line */}
            {todayLineX >= 0 && (
              <line
                x1={todayLineX}
                y1={HEADER_HEIGHT}
                x2={todayLineX}
                y2={totalHeight}
                className="stroke-blue-600 dark:stroke-blue-400"
                strokeWidth={1.5}
                strokeDasharray="4 3"
              />
            )}

            {/* Gantt Bars (Parents & Indented Sub-Tasks) */}
            {rows.map((row) => {
              const barX = row.startIdx * colWidth + 4;
              const barW = Math.max(colWidth - 8, row.durationDays * colWidth - 8);
              const isSelected =
                selectedBar &&
                selectedBar.kind === row.kind &&
                selectedBar.taskId === row.task.id &&
                (row.kind === 'task' || selectedBar.subTaskId === row.subTask?.id);

              if (row.kind === 'task') {
                const barH = 22;
                const barY = row.yTop + (row.rowHeight - barH) / 2;
                const progressW =
                  row.progressPct > 0
                    ? Math.max(6, Math.round((barW * row.progressPct) / 100))
                    : 0;

                const trackFillClass = row.completed
                  ? 'fill-emerald-200 dark:fill-emerald-900/70'
                  : row.isOverdue
                    ? 'fill-rose-200 dark:fill-rose-900/60'
                    : row.task.priority === 'high'
                      ? 'fill-amber-200/90 dark:fill-amber-900/60'
                      : 'fill-blue-200/90 dark:fill-blue-900/60';

                const fillClass = row.completed
                  ? 'fill-emerald-600 dark:fill-emerald-500'
                  : row.isOverdue
                    ? 'fill-rose-600 dark:fill-rose-500'
                    : row.task.priority === 'high'
                      ? 'fill-amber-600 dark:fill-amber-500'
                      : 'fill-blue-600 dark:fill-blue-500';

                const strokeClass = isSelected
                  ? 'stroke-slate-900 dark:stroke-white'
                  : row.completed
                    ? 'stroke-emerald-600/50 dark:stroke-emerald-500/60'
                    : row.isOverdue
                      ? 'stroke-rose-500/70'
                      : row.task.priority === 'high'
                        ? 'stroke-amber-600/60'
                        : 'stroke-blue-600/60';

                const labelRightX = barX + barW + 7;
                const barSummary = `${formatShortDate(row.startDate)}–${formatShortDate(
                  row.dueDate
                )}${row.progressPct > 0 ? ` · ${row.progressPct}%` : ''}`;

                return (
                  <g
                    key={`bar-${row.key}`}
                    onClick={() => setSelectedBar({ kind: 'task', taskId: row.task.id })}
                    className="cursor-pointer"
                  >
                    <title>{`${row.task.title}\n${row.startDate} → ${row.dueDate} (${row.durationDays}d) · ${row.progressPct}% complete`}</title>
                    <rect
                      x={barX}
                      y={barY}
                      width={barW}
                      height={barH}
                      rx={5}
                      className={`${trackFillClass} ${strokeClass}`}
                      strokeWidth={isSelected ? 1.8 : 1}
                    />
                    {progressW > 0 && (
                      <rect
                        x={barX}
                        y={barY}
                        width={Math.min(barW, progressW)}
                        height={barH}
                        rx={5}
                        className={fillClass}
                      />
                    )}
                    {/* Accent left edge cap when progress is 0 */}
                    {progressW === 0 && (
                      <rect
                        x={barX}
                        y={barY}
                        width={4}
                        height={barH}
                        rx={2}
                        className={fillClass}
                      />
                    )}
                    <text
                      x={labelRightX}
                      y={barY + 14.5}
                      className="text-[10.5px] font-mono fill-slate-600 dark:fill-slate-300"
                    >
                      {barSummary}
                    </text>
                  </g>
                );
              }

              // Sub-task bar + hierarchy elbow connector
              const subBarH = 16;
              const subBarY = row.yTop + (row.rowHeight - subBarH) / 2;
              const subCenterY = subBarY + subBarH / 2;
              const parentEdgeX =
                typeof row.parentStartIdx === 'number'
                  ? row.parentStartIdx * colWidth + 10
                  : barX - 8;

              const subFillClass = row.completed
                ? 'fill-emerald-500/85 dark:fill-emerald-500/80'
                : row.isOverdue
                  ? 'fill-rose-500/85 dark:fill-rose-500/80'
                  : 'fill-sky-500/85 dark:fill-sky-400/80';

              return (
                <g
                  key={`bar-${row.key}`}
                  onClick={() =>
                    setSelectedBar({
                      kind: 'subtask',
                      taskId: row.task.id,
                      subTaskId: row.subTask?.id,
                    })
                  }
                  className="cursor-pointer"
                >
                  <title>{`${row.subTask?.title}\n${row.startDate} → ${row.dueDate} (${row.durationDays}d)${row.completed ? ' · Completed' : ''}`}</title>
                  {typeof row.parentCenterY === 'number' && barX > parentEdgeX + 2 && (
                    <path
                      d={`M ${parentEdgeX} ${row.parentCenterY + 11} L ${parentEdgeX} ${subCenterY} L ${barX - 2} ${subCenterY}`}
                      fill="none"
                      className="stroke-slate-300 dark:stroke-slate-700"
                      strokeWidth={1}
                    />
                  )}
                  <rect
                    x={barX}
                    y={subBarY}
                    width={barW}
                    height={subBarH}
                    rx={4}
                    className={`${subFillClass} ${
                      isSelected ? 'stroke-slate-900 dark:stroke-white' : 'stroke-transparent'
                    }`}
                    strokeWidth={isSelected ? 1.6 : 0}
                  />
                  <text
                    x={barX + barW + 6}
                    y={subBarY + 11.5}
                    className="text-[10px] font-mono fill-slate-500 dark:fill-slate-400"
                  >
                    {formatShortDate(row.startDate)}–{formatShortDate(row.dueDate)}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>
    </div>
  );
}
