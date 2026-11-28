import { useMemo, useState } from 'react';
import {
  Building2,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Plus,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { CalendarEvent, CalendarSource, ResourceMailbox } from '../types';
import { Avatar } from './Avatar';
import { CURRENT_USER } from '../data/seedData';

interface CalendarViewProps {
  sources: CalendarSource[];
  events: CalendarEvent[];
  resources: ResourceMailbox[];
  onToggleSource: (sourceId: string) => void;
  onAddEvent: (event: Omit<CalendarEvent, 'id'>) => void;
  onUpdateRsvp: (eventId: string, rsvp: 'accepted' | 'tentative' | 'declined') => void;
  onDeleteEvent: (eventId: string) => void;
}

const WEEK_DATES = [
  { date: '2026-11-26', dayLabel: 'Thu', dayNum: '26' },
  { date: '2026-11-27', dayLabel: 'Fri', dayNum: '27', isToday: true },
  { date: '2026-11-28', dayLabel: 'Sat', dayNum: '28' },
  { date: '2026-11-29', dayLabel: 'Sun', dayNum: '29' },
  { date: '2026-11-30', dayLabel: 'Mon', dayNum: '30' },
  { date: '2026-12-01', dayLabel: 'Tue', dayNum: '1' },
  { date: '2026-12-02', dayLabel: 'Wed', dayNum: '2' },
];

const HOURS = ['08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00'];

export function CalendarView({
  sources,
  events,
  resources,
  onToggleSource,
  onAddEvent,
  onUpdateRsvp,
  onDeleteEvent,
}: CalendarViewProps) {
  const [viewMode, setViewMode] = useState<'week' | 'agenda'>('week');
  const [selectedEventId, setSelectedEventId] = useState<string | null>(events[0]?.id ?? null);
  const [showCreateModal, setShowCreateModal] = useState(false);

  const [title, setTitle] = useState('');
  const [date, setDate] = useState('2026-11-27');
  const [startTime, setStartTime] = useState('15:00');
  const [endTime, setEndTime] = useState('16:00');
  const [location, setLocation] = useState('Boardroom A — Floor 12');
  const [calendarId, setCalendarId] = useState(sources[0]?.id ?? 'cal-personal');
  const [selectedResourceId, setSelectedResourceId] = useState<string>('');
  const [minCapacityFilter, setMinCapacityFilter] = useState<number>(0);
  const [description, setDescription] = useState('');
  const [bookingConflict, setBookingConflict] = useState<string | null>(null);

  const enabledSourceIds = useMemo(
    () => new Set(sources.filter((s) => s.enabled).map((s) => s.id)),
    [sources]
  );

  const visibleEvents = useMemo(
    () =>
      events
        .filter((ev) => enabledSourceIds.has(ev.calendarId))
        .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`)),
    [events, enabledSourceIds]
  );

  const selectedEvent = useMemo(
    () => visibleEvents.find((e) => e.id === selectedEventId) ?? null,
    [visibleEvents, selectedEventId]
  );

  const handleSelectResource = (resId: string) => {
    setSelectedResourceId(resId);
    setBookingConflict(null);
    if (!resId) return;
    const res = resources.find((r) => r.id === resId);
    if (res) {
      setLocation(`${res.name} (${res.location})`);
      const matchingSource = sources.find((s) => s.id === res.calendarSourceId);
      if (matchingSource) setCalendarId(matchingSource.id);
    }
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    if (selectedResourceId) {
      const conflict = events.find(
        (ev) =>
          ev.resourceId === selectedResourceId &&
          ev.date === date &&
          ev.startTime < endTime &&
          ev.endTime > startTime
      );
      if (conflict) {
        setBookingConflict(
          `Resource conflict: already booked for "${conflict.title}" (${conflict.startTime}–${conflict.endTime}).`
        );
        return;
      }
    }

    const chosenResource = resources.find((r) => r.id === selectedResourceId);
    onAddEvent({
      calendarId: chosenResource
        ? sources.find((s) => s.id === chosenResource.calendarSourceId)?.id ?? calendarId
        : calendarId,
      title: title.trim(),
      date,
      startTime,
      endTime,
      location: location.trim() || 'AlphaNova Meet',
      resourceId: selectedResourceId || undefined,
      organizer: {
        name: CURRENT_USER.name,
        email: CURRENT_USER.email,
        avatar: CURRENT_USER.avatar,
      },
      attendees: [
        {
          name: CURRENT_USER.name,
          email: CURRENT_USER.email,
          avatar: CURRENT_USER.avatar,
          rsvp: 'accepted',
        },
        ...(chosenResource
          ? [
              {
                name: chosenResource.name,
                email: chosenResource.email,
                rsvp:
                  chosenResource.bookingPolicy === 'Auto-Accept'
                    ? ('accepted' as const)
                    : ('tentative' as const),
              },
            ]
          : []),
      ],
      description: description.trim() || 'Scheduled via AlphaNova CalDAV.',
      myRsvp: 'accepted',
    });
    setTitle('');
    setDescription('');
    setSelectedResourceId('');
    setBookingConflict(null);
    setShowCreateModal(false);
  };

  const getSource = (id: string) => sources.find((s) => s.id === id);
  const getResource = (id?: string) => resources.find((r) => r.id === id);

  return (
    <div className="flex flex-1 min-h-0 overflow-hidden bg-white dark:bg-slate-950">
      {/* Left Calendar Sources Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col border-r border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 p-4 space-y-6 overflow-y-auto">
        <div>
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            New Event
          </button>
        </div>

        <div className="space-y-2.5">
          <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Calendars &amp; Resources
          </h2>
          <div className="space-y-1.5">
            {sources.map((src) => {
              const linkedRes = resources.find((r) => r.calendarSourceId === src.id);
              return (
                <label
                  key={src.id}
                  className="flex items-start gap-2.5 p-2 rounded-md hover:bg-slate-200/50 dark:hover:bg-slate-800/60 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={src.enabled}
                    onChange={() => onToggleSource(src.id)}
                    className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 text-blue-700 focus:ring-blue-600 cursor-pointer"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                      {src.name}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {linkedRes
                        ? `${linkedRes.resourceType} · Cap ${linkedRes.capacity} · ${linkedRes.status}`
                        : `${src.type.charAt(0).toUpperCase() + src.type.slice(1)} · CalDAV`}
                    </div>
                  </div>
                </label>
              );
            })}
          </div>
        </div>

        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Upcoming Today
          </h3>
          {visibleEvents
            .filter((ev) => ev.date === '2026-11-27')
            .map((ev) => (
              <button
                key={ev.id}
                type="button"
                onClick={() => setSelectedEventId(ev.id)}
                className="w-full text-left p-2.5 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-400 transition-colors cursor-pointer"
              >
                <div className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                  {ev.title}
                </div>
                <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-0.5">
                  {ev.startTime} – {ev.endTime}
                </div>
              </button>
            ))}
        </div>
      </aside>

      {/* Main Schedule Grid */}
      <main className="flex-1 min-w-0 flex flex-col overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <h1 className="text-base font-semibold text-slate-950 dark:text-white">
              Nov 26 – Dec 2, 2026
            </h1>
            <div className="flex items-center gap-1 text-slate-500">
              <button
                type="button"
                onClick={() => setViewMode('week')}
                className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Previous week"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('week')}
                className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Next week"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center p-0.5 bg-slate-100 dark:bg-slate-900 rounded-md">
              <button
                type="button"
                onClick={() => setViewMode('week')}
                className={`px-3 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                  viewMode === 'week'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Week Grid
              </button>
              <button
                type="button"
                onClick={() => setViewMode('agenda')}
                className={`px-3 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                  viewMode === 'agenda'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Agenda List
              </button>
            </div>
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Event
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto">
          {viewMode === 'week' ? (
            <div className="min-w-[780px]">
              {/* Day Headers */}
              <div className="grid grid-cols-[72px_repeat(7,1fr)] border-b border-slate-200 dark:border-slate-800 sticky top-0 bg-white dark:bg-slate-950 z-10">
                <div className="p-2 text-[11px] font-mono text-slate-400 text-right pr-3">
                  PST
                </div>
                {WEEK_DATES.map((d) => (
                  <div
                    key={d.date}
                    className={`px-3 py-2.5 border-l border-slate-100 dark:border-slate-800/80 ${
                      d.isToday ? 'bg-blue-50/50 dark:bg-blue-950/30' : ''
                    }`}
                  >
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {d.dayLabel}
                    </div>
                    <div
                      className={`text-base font-semibold font-mono tabular-nums ${
                        d.isToday
                          ? 'text-blue-700 dark:text-blue-400'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {d.dayNum}
                    </div>
                  </div>
                ))}
              </div>

              {/* Hourly Rows */}
              <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {HOURS.map((hour) => {
                  const hourPrefix = hour.slice(0, 2);
                  return (
                    <div
                      key={hour}
                      className="grid grid-cols-[72px_repeat(7,1fr)] min-h-[68px]"
                    >
                      <div className="p-2 pr-3 text-right text-[11px] font-mono tabular-nums text-slate-400">
                        {hour}
                      </div>
                      {WEEK_DATES.map((d) => {
                        const slotEvents = visibleEvents.filter(
                          (ev) => ev.date === d.date && ev.startTime.startsWith(hourPrefix)
                        );
                        return (
                          <div
                            key={`${d.date}-${hour}`}
                            onClick={() => {
                              setDate(d.date);
                              setStartTime(hour);
                              const nextHour = String(Number(hourPrefix) + 1).padStart(2, '0');
                              setEndTime(`${nextHour}:00`);
                              setShowCreateModal(true);
                            }}
                            className="border-l border-slate-100 dark:border-slate-800/80 p-1 space-y-1 hover:bg-slate-50/80 dark:hover:bg-slate-900/40 cursor-pointer transition-colors"
                          >
                            {slotEvents.map((ev) => {
                              const src = getSource(ev.calendarId);
                              const isSelected = ev.id === selectedEventId;
                              return (
                                <button
                                  key={ev.id}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedEventId(ev.id);
                                  }}
                                  className={`w-full text-left px-2 py-1.5 rounded border text-xs transition-all cursor-pointer ${
                                    src?.colorClass ?? 'bg-blue-50 text-blue-900'
                                  } ${src?.borderClass ?? 'border-blue-200'} ${
                                    isSelected ? 'ring-2 ring-blue-600' : ''
                                  }`}
                                >
                                  <div className="font-semibold truncate">{ev.title}</div>
                                  <div className="text-[10px] font-mono tabular-nums opacity-80">
                                    {ev.startTime}–{ev.endTime}
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="p-6 max-w-3xl space-y-3">
              {visibleEvents.map((ev) => {
                const src = getSource(ev.calendarId);
                return (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => setSelectedEventId(ev.id)}
                    className={`w-full text-left p-4 rounded-lg border transition-colors cursor-pointer ${
                      ev.id === selectedEventId
                        ? 'border-blue-600 bg-blue-50/40 dark:bg-blue-950/30'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900/50'
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-4">
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {ev.title}
                      </div>
                      <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                        {ev.date} · {ev.startTime}–{ev.endTime}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {ev.location} · {src?.name}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </main>

      {/* Event Details Panel */}
      {selectedEvent && (
        <aside className="hidden xl:flex w-80 shrink-0 flex-col border-l border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/40 p-5 overflow-y-auto">
          <div className="flex items-start justify-between gap-2 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {getSource(selectedEvent.calendarId)?.name}
              </div>
              <h2 className="text-base font-semibold text-slate-950 dark:text-white mt-1 leading-snug">
                {selectedEvent.title}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onDeleteEvent(selectedEvent.id)}
              className="p-1.5 rounded text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
              title="Delete event"
              aria-label="Delete event"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>

          <div className="py-4 space-y-3 text-xs border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2.5 text-slate-700 dark:text-slate-300">
              <Clock className="w-4 h-4 text-slate-400 shrink-0" />
              <span className="font-mono tabular-nums">
                {selectedEvent.date} · {selectedEvent.startTime} – {selectedEvent.endTime} PST
              </span>
            </div>
            <div className="flex items-center gap-2.5 text-slate-700 dark:text-slate-300">
              <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
              <span>{selectedEvent.location}</span>
            </div>
            {(() => {
              const res = getResource(selectedEvent.resourceId);
              if (!res) return null;
              return (
                <div className="flex items-start gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 text-slate-700 dark:text-slate-300">
                  <Building2 className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <div className="font-medium text-slate-900 dark:text-slate-100">
                      {res.name}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      {res.resourceType} · Capacity {res.capacity} · {res.bookingPolicy}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      {res.email}
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* RSVP Control */}
          <div className="py-4 border-b border-slate-200 dark:border-slate-800 space-y-2">
            <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Your RSVP
            </div>
            <div className="grid grid-cols-3 gap-1 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-md">
              {(['accepted', 'tentative', 'declined'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => onUpdateRsvp(selectedEvent.id, status)}
                  className={`py-1.5 text-xs font-medium rounded capitalize transition-colors cursor-pointer ${
                    selectedEvent.myRsvp === status
                      ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {status === 'accepted' ? 'Yes' : status === 'tentative' ? 'Maybe' : 'No'}
                </button>
              ))}
            </div>
          </div>

          {/* Description */}
          <div className="py-4 border-b border-slate-200 dark:border-slate-800 space-y-1.5">
            <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">Agenda</div>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {selectedEvent.description}
            </p>
          </div>

          {/* Attendees */}
          <div className="pt-4 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
              <Users className="w-3.5 h-3.5" />
              <span>Attendees ({selectedEvent.attendees.length})</span>
            </div>
            <div className="space-y-2">
              {selectedEvent.attendees.map((att) => (
                <div key={att.email} className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Avatar name={att.name} src={att.avatar} size="xs" />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                        {att.name}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">{att.email}</div>
                    </div>
                  </div>
                  <span className="text-[11px] capitalize text-slate-500 dark:text-slate-400 shrink-0">
                    {att.rsvp}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </aside>
      )}

      {/* Create Event & Room Selection Modal */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Create Calendar Event"
        >
          <form
            onSubmit={handleCreateSubmit}
            className="w-full max-w-lg rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Schedule Event &amp; Book Room
              </h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3.5 text-sm max-h-[75vh] overflow-y-auto">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Title
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Quarterly Security Architecture Sync"
                  className="w-full px-3 py-2 text-sm rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => {
                      setDate(e.target.value);
                      setBookingConflict(null);
                    }}
                    className="w-full px-2.5 py-2 text-xs font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Start
                  </label>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => {
                      setStartTime(e.target.value);
                      setBookingConflict(null);
                    }}
                    className="w-full px-2.5 py-2 text-xs font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    End
                  </label>
                  <input
                    type="time"
                    value={endTime}
                    onChange={(e) => {
                      setEndTime(e.target.value);
                      setBookingConflict(null);
                    }}
                    className="w-full px-2.5 py-2 text-xs font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
              {bookingConflict && (
                <div className="p-2.5 rounded border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300">
                  {bookingConflict}
                </div>
              )}

              {/* Room & Resource Mailbox Picker with Capacity & Custom Location Details */}
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Select Resource Room / Equipment
                  </label>
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                    <span>Min capacity:</span>
                    <select
                      aria-label="Minimum room capacity"
                      value={minCapacityFilter}
                      onChange={(e) => setMinCapacityFilter(Number(e.target.value))}
                      className="px-1.5 py-0.5 text-[11px] font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200"
                    >
                      <option value={0}>Any</option>
                      <option value={6}>6+ seats</option>
                      <option value={10}>10+ seats</option>
                      <option value={16}>16+ seats</option>
                    </select>
                  </div>
                </div>

                <div className="max-h-44 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
                  <button
                    type="button"
                    onClick={() => handleSelectResource('')}
                    className={`w-full text-left px-3 py-2 text-xs transition-colors cursor-pointer ${
                      selectedResourceId === ''
                        ? 'bg-blue-50/70 dark:bg-blue-950/40 font-semibold text-blue-900 dark:text-blue-200'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-900'
                    }`}
                  >
                    No resource mailbox (virtual / custom location)
                  </button>
                  {resources
                    .filter((res) => res.capacity >= minCapacityFilter)
                    .map((res) => {
                      const isChosen = selectedResourceId === res.id;
                      const isDisabled = res.status === 'Maintenance';
                      const hasTimeConflict = events.some(
                        (ev) =>
                          ev.resourceId === res.id &&
                          ev.date === date &&
                          ev.startTime < endTime &&
                          ev.endTime > startTime
                      );

                      return (
                        <button
                          key={res.id}
                          type="button"
                          disabled={isDisabled}
                          onClick={() => handleSelectResource(res.id)}
                          className={`w-full text-left px-3 py-2.5 transition-colors ${
                            isDisabled
                              ? 'opacity-55 cursor-not-allowed bg-slate-50/60 dark:bg-slate-900/40'
                              : isChosen
                                ? 'bg-blue-50/70 dark:bg-blue-950/40 cursor-pointer'
                                : 'hover:bg-slate-50 dark:hover:bg-slate-900/60 cursor-pointer'
                          }`}
                        >
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {res.name}
                            </span>
                            <span className="text-[11px] font-mono tabular-nums text-slate-700 dark:text-slate-300 shrink-0">
                              {res.resourceType === 'Room'
                                ? `Cap ${res.capacity} seats`
                                : `Cap ${res.capacity} unit`}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                            <span className="truncate">{res.location}</span>
                            <span
                              className={`shrink-0 font-medium ${
                                isDisabled
                                  ? 'text-amber-700 dark:text-amber-400'
                                  : hasTimeConflict
                                    ? 'text-red-700 dark:text-red-400'
                                    : 'text-emerald-700 dark:text-emerald-400'
                              }`}
                            >
                              {isDisabled
                                ? 'Maintenance'
                                : hasTimeConflict
                                  ? 'Booked at this time'
                                  : res.bookingPolicy}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                </div>

                {/* Live Summary of Chosen Resource Mailbox */}
                {(() => {
                  const chosen = getResource(selectedResourceId);
                  if (!chosen) return null;
                  return (
                    <div className="p-3 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 text-xs space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {chosen.name}
                        </span>
                        <span className="font-mono tabular-nums text-blue-700 dark:text-blue-400 font-medium">
                          Limit: {chosen.capacity} {chosen.resourceType === 'Room' ? 'seats' : 'unit'}
                        </span>
                      </div>
                      <div className="text-slate-600 dark:text-slate-300">
                        Location: {chosen.location}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                        {chosen.email} · {chosen.bookingPolicy}
                        {chosen.features.length > 0 ? ` · ${chosen.features.join(', ')}` : ''}
                      </div>
                    </div>
                  );
                })()}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Calendar
                  </label>
                  <select
                    value={calendarId}
                    onChange={(e) => setCalendarId(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    {sources.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Location Override
                  </label>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Agenda Notes
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional meeting notes..."
                  className="w-full px-3 py-2 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 resize-none"
                />
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-200/70 rounded cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 text-xs font-semibold bg-blue-700 hover:bg-blue-800 text-white rounded cursor-pointer"
              >
                Save Event
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
