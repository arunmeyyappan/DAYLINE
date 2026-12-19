import { useState, useEffect, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { 
  Plus, ChevronLeft, ChevronRight, Calendar as CalendarIcon,
  Clock, MapPin, Trash2, Edit2, MoreVertical,
  Sun, Moon, Grid, List, X
} from 'lucide-react';
import toast from 'react-hot-toast';
import { cn } from '../../utils/cn';
import { format, startOfMonth, endOfMonth, startOfWeek, endOfWeek, addMonths, subMonths, addDays, isSameDay, isToday, isSameMonth, eachDayOfInterval } from 'date-fns';
import { formatTime, formatDate, formatMonthYear } from '../../utils/date';
import { btn, btnPrimary, btnSecondary, btnGhost, btnSm, btnIcon, card, badge, badgePrimary, section, pageTitle, pageSubtitle, animateIn } from '../../components/ui/styles';
import { CalendarEvent } from '@dayline/shared';

// Demo data
const demoEvents: CalendarEvent[] = [
  { id: '1', userId: '1', title: 'Team Standup', description: 'Daily sync', startTime: new Date(new Date().setHours(9, 0, 0, 0)), endTime: new Date(new Date().setHours(9, 30, 0, 0)), allDay: false, color: '#8B78F6', calendarId: '1', reminders: [], source: 'local', isCancelled: false, createdAt: new Date(), updatedAt: new Date() },
  { id: '2', userId: '1', title: 'Design Review', description: 'Review new dashboard mockups', startTime: new Date(new Date().setHours(11, 0, 0, 0)), endTime: new Date(new Date().setHours(12, 0, 0, 0)), allDay: false, color: '#48B88A', calendarId: '1', reminders: [], source: 'local', isCancelled: false, createdAt: new Date(), updatedAt: new Date() },
  { id: '3', userId: '1', title: 'Lunch Break', startTime: new Date(new Date().setHours(13, 0, 0, 0)), endTime: new Date(new Date().setHours(14, 0, 0, 0)), allDay: false, color: '#E8A34D', calendarId: '1', reminders: [], source: 'local', isCancelled: false, createdAt: new Date(), updatedAt: new Date() },
  { id: '4', userId: '1', title: 'Project Planning', startTime: new Date(new Date().setHours(14, 30, 0, 0)), endTime: new Date(new Date().setHours(16, 0, 0, 0)), allDay: false, color: '#8B78F6', calendarId: '1', reminders: [], source: 'local', isCancelled: false, createdAt: new Date(), updatedAt: new Date() },
  { id: '5', userId: '1', title: 'Weekend Trip', startTime: new Date(new Date().setDate(new Date().getDate() + 3)), endTime: new Date(new Date().setDate(new Date().getDate() + 5)), allDay: true, color: '#E36C78', calendarId: '1', reminders: [], source: 'local', isCancelled: false, createdAt: new Date(), updatedAt: new Date() },
];

const calendars = [
  { id: '1', name: 'Personal', color: '#8B78F6', isPrimary: true },
  { id: '2', name: 'Work', color: '#48B88A', isPrimary: false },
];

type ViewMode = 'month' | 'week' | 'day';

const eventSchema = z.object({
  title: z.string().min(1, 'Title is required').max(200),
  description: z.string().max(5000).optional(),
  startTime: z.date(),
  endTime: z.date(),
  allDay: z.boolean().default(false),
  location: z.string().max(500).optional(),
  calendarId: z.string().min(1, 'Select a calendar'),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
});

type EventForm = z.infer<typeof eventSchema>;

export function CalendarPage() {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [viewMode, setViewMode] = useState<ViewMode>('month');
  const [events, setEvents] = useState<CalendarEvent[]>(demoEvents);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);

  const form = useForm<EventForm>({
    resolver: zodResolver(eventSchema),
    defaultValues: {
      title: '',
      description: '',
      startTime: new Date(),
      endTime: new Date(Date.now() + 3600000),
      allDay: false,
      location: '',
      calendarId: '1',
      color: '#8B78F6',
    },
  });

  const { register, handleSubmit, reset, setValue, watch, formState: { errors } } = form;

  // Memoized computations
  const monthStart = useMemo(() => startOfMonth(currentDate), [currentDate]);
  const monthEnd = useMemo(() => endOfMonth(currentDate), [currentDate]);
  const calendarStart = useMemo(() => startOfWeek(monthStart, { weekStartsOn: 1 }), [monthStart]);
  const calendarEnd = useMemo(() => endOfWeek(monthEnd, { weekStartsOn: 1 }), [monthEnd]);
  const days = useMemo(() => eachDayOfInterval({ start: calendarStart, end: calendarEnd }), [calendarStart, calendarEnd]);
  
  const weekStart = useMemo(() => startOfWeek(currentDate, { weekStartsOn: 1 }), [currentDate]);
  const weekEnd = useMemo(() => endOfWeek(currentDate, { weekStartsOn: 1 }), [currentDate]);
  const weekDays = useMemo(() => eachDayOfInterval({ start: weekStart, end: weekEnd }), [weekStart, weekEnd]);

  const eventsForSelectedDate = useMemo(() => {
    if (!selectedDate) return [];
    return events.filter(e => isSameDay(e.startTime, selectedDate) || (e.allDay && isSameDay(e.startTime, selectedDate)));
  }, [events, selectedDate]);

  const handleCreate = (data: EventForm) => {
    const newEvent: CalendarEvent = {
      id: crypto.randomUUID(),
      userId: '1',
      ...data,
      reminders: [],
      source: 'local',
      isCancelled: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    setEvents(prev => [...prev, newEvent]);
    toast.success('Event created');
    reset();
    setShowCreateModal(false);
  };

  const handleUpdate = (data: EventForm) => {
    if (!editingEvent) return;
    setEvents(prev => prev.map(e => e.id === editingEvent.id ? { ...e, ...data, updatedAt: new Date() } : e));
    toast.success('Event updated');
    reset();
    setEditingEvent(null);
  };

  const handleDelete = (id: string) => {
    setEvents(prev => prev.filter(e => e.id !== id));
    toast.success('Event deleted');
  };

  const startEdit = (event: CalendarEvent) => {
    setEditingEvent(event);
    reset({
      title: event.title,
      description: event.description,
      startTime: event.startTime,
      endTime: event.endTime,
      allDay: event.allDay,
      location: event.location,
      calendarId: event.calendarId,
      color: event.color,
    });
  };

  const navigateMonth = (direction: 'prev' | 'next') => {
    setCurrentDate(direction === 'prev' ? subMonths(currentDate, 1) : addMonths(currentDate, 1));
  };

  const navigateWeek = (direction: 'prev' | 'next') => {
    setCurrentDate(direction === 'prev' ? addDays(currentDate, -7) : addDays(currentDate, 7));
  };

  const navigateDay = (direction: 'prev' | 'next') => {
    setCurrentDate(direction === 'prev' ? addDays(currentDate, -1) : addDays(currentDate, 1));
  };

  const goToToday = () => {
    setCurrentDate(new Date());
    setSelectedDate(new Date());
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className={pageTitle}>Calendar</h1>
          <p className={pageSubtitle}>Manage your schedule and events</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex border border-border rounded-lg overflow-hidden">
            <button onClick={() => setViewMode('month')} className={cn(btn, btnGhost, 'px-3 py-2', viewMode === 'month' && 'bg-accent-primary/10 text-accent-primary')}>
              <Grid className="w-4 h-4" />
            </button>
            <button onClick={() => setViewMode('week')} className={cn(btn, btnGhost, 'px-3 py-2', viewMode === 'week' && 'bg-accent-primary/10 text-accent-primary')}>
              <List className="w-4 h-4" />
            </button>
            <button onClick={() => setViewMode('day')} className={cn(btn, btnGhost, 'px-3 py-2', viewMode === 'day' && 'bg-accent-primary/10 text-accent-primary')}>
              <Sun className="w-4 h-4" />
            </button>
          </div>
          <button onClick={goToToday} className={cn(btn, btnSecondary, btnSm)}>
            <CalendarIcon className="w-4 h-4" />
            Today
          </button>
          <button onClick={() => { reset(); setEditingEvent(null); setShowCreateModal(true); }} className={cn(btn, btnPrimary)}>
            <Plus className="w-4 h-4" />
            Add Event
          </button>
        </div>
      </div>

      {/* Calendar View */}
      <div className={cn(card, 'overflow-hidden')}>
        {viewMode === 'month' && (
          <MonthView
            currentDate={currentDate}
            days={days}
            events={events}
            onDateClick={setSelectedDate}
            selectedDate={selectedDate}
            onNavigate={navigateMonth}
            monthStart={monthStart}
            monthEnd={monthEnd}
          />
        )}
        {viewMode === 'week' && (
          <WeekView
            currentDate={currentDate}
            weekDays={weekDays}
            events={events}
            onDateClick={setSelectedDate}
            selectedDate={selectedDate}
            onNavigate={navigateWeek}
            weekStart={weekStart}
            weekEnd={weekEnd}
          />
        )}
        {viewMode === 'day' && (
          <DayView
            currentDate={currentDate}
            events={events}
            onDateClick={setSelectedDate}
            selectedDate={selectedDate}
            onNavigate={navigateDay}
          />
        )}
      </div>

      {/* Selected Date Events Panel */}
      {selectedDate && (
        <div className={cn(card, animateIn)}>
          <div className="p-4 border-b border-border flex items-center justify-between">
            <h3 className="text-heading-sm font-semibold text-text-primary">
              {isToday(selectedDate) ? 'Today' : formatDate(selectedDate, true)}
            </h3>
            <span className={cn(badge, badgePrimary)}>{eventsForSelectedDate.length} event{eventsForSelectedDate.length !== 1 ? 's' : ''}</span>
          </div>
          <div className="divide-y divide-border">
            {eventsForSelectedDate.length === 0 ? (
              <div className="p-8 text-center text-text-secondary">
                <CalendarIcon className="w-10 h-10 mx-auto mb-2 opacity-50" />
                <p className="text-body-sm">No events scheduled</p>
                <p className="text-caption">Enjoy your free time!</p>
              </div>
            ) : (
              eventsForSelectedDate.map(event => (
                <EventListItem
                  key={event.id}
                  event={event}
                  onEdit={startEdit}
                  onDelete={handleDelete}
                />
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================
// Month View
// ============================================

function MonthView({ currentDate, days, events, onDateClick, selectedDate, onNavigate, monthStart, monthEnd }: {
  currentDate: Date;
  days: Date[];
  events: CalendarEvent[];
  onDateClick: (date: Date) => void;
  selectedDate: Date | null;
  onNavigate: (direction: 'prev' | 'next') => void;
  monthStart: Date;
  monthEnd: Date;
}) {
  const weekDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  return (
    <div>
      {/* Header */}
      <div className="p-4 border-b border-border flex items-center justify-between">
        <button onClick={() => onNavigate('prev')} className={cn(btn, btnGhost, btnIcon)} aria-label="Previous month">
          <ChevronLeft className="w-5 h-5" />
        </button>
        <h2 className="text-heading-md font-semibold text-text-primary">{formatMonthYear(currentDate)}</h2>
        <button onClick={() => onNavigate('next')} className={cn(btn, btnGhost, btnIcon)} aria-label="Next month">
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      {/* Weekday Headers */}
      <div className="grid grid-cols-7 border-b border-border">
        {weekDays.map(day => (
          <div key={day} className="p-3 text-center text-caption font-medium text-text-secondary">
            {day}
          </div>
        ))}
      </div>

      {/* Days Grid */}
      <div className="grid grid-cols-7">
        {days.map((day, index) => {
          const isCurrentMonth = isSameMonth(day, monthStart);
          const isSelected = selectedDate && isSameDay(day, selectedDate);
          const isTodayDate = isToday(day);
          const dayEvents = events.filter(e => isSameDay(e.startTime, day) || (e.allDay && isSameDay(e.startTime, day)));
          
          return (
            <button
              key={day.toISOString()}
              onClick={() => onDateClick(day)}
              className={cn(
                'relative min-h-[100px] p-2 flex flex-col',
                !isCurrentMonth && 'text-text-secondary/50',
                isSelected && 'bg-accent-primary/10',
                isTodayDate && !isSelected && 'bg-accent-primary/5 ring-1 ring-accent-primary/20',
                'hover:bg-surface-secondary transition-colors'
              )}
              aria-selected={!!isSelected}
              aria-label={format(day, 'EEEE, MMMM d, yyyy')}
            >
              <span className={cn(
                'text-body font-medium',
                isTodayDate && 'text-accent-primary',
                !isCurrentMonth && 'text-text-secondary/50'
              )}>
                {format(day, 'd')}
              </span>
              
              {dayEvents.length > 0 && (
                <div className="flex-1 mt-1 overflow-hidden space-y-1">
                  {dayEvents.slice(0, 3).map(event => (
                    <div
                      key={event.id}
                      className="h-1.5 rounded"
                      style={{ backgroundColor: event.color }}
                    />
                  ))}
                  {dayEvents.length > 3 && (
                    <div className="text-[10px] text-text-secondary text-center">+{dayEvents.length - 3} more</div>
                  )}
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ============================================
// Week View
// ============================================

function WeekView({ currentDate, weekDays, events, onDateClick, selectedDate, onNavigate, weekStart, weekEnd }: {
  currentDate: Date;
  weekDays: Date[];
  events: CalendarEvent[];
  onDateClick: (date: Date) => void;
  selectedDate: Date | null;
  onNavigate: (direction: 'prev' | 'next') => void;
  weekStart: Date;
  weekEnd: Date;
}) {
  const weekDaysLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  return (
    <div>
      {/* Header */}
      <div className="p-4 border-b border-border flex items-center justify-between">
        <button onClick={() => onNavigate('prev')} className={cn(btn, btnGhost, btnIcon)} aria-label="Previous week">
          <ChevronLeft className="w-5 h-5" />
        </button>
        <h2 className="text-heading-md font-semibold text-text-primary">
          {format(weekStart, 'MMM d')} - {format(weekEnd, 'MMM d, yyyy')}
        </h2>
        <button onClick={() => onNavigate('next')} className={cn(btn, btnGhost, btnIcon)} aria-label="Next week">
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      {/* Week Grid */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse" style={{ minWidth: '700px' }}>
          <thead>
            <tr className="border-b border-border">
              <th className="w-20 p-2 text-caption font-medium text-text-secondary">Time</th>
              {weekDays.map((day, index) => (
                <th key={day.toISOString()} className={cn(
                  'p-2 text-center border-l border-border',
                  isToday(day) && 'bg-accent-primary/5',
                  selectedDate && isSameDay(day, selectedDate) && 'bg-accent-primary/10'
                )}>
                  <div className={cn('text-caption font-medium', isToday(day) && 'text-accent-primary')}>
                    {weekDaysLabels[index]}
                  </div>
                  <div className={cn('text-body font-semibold mt-1', isToday(day) && 'text-accent-primary', selectedDate && isSameDay(day, selectedDate) && 'text-accent-primary')}>
                    {format(day, 'd')}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 24 }, (_, hour) => (
              <tr key={hour}>
                <td className="w-20 p-1 text-right text-caption text-text-secondary border-r border-border">
                  {format(new Date().setHours(hour, 0, 0, 0), 'h a')}
                </td>
                {weekDays.map(day => (
                  <td key={day.toISOString()} className={cn(
                    'relative border-l border-border border-t border-border/50 min-h-[60px]',
                    isToday(day) && 'bg-accent-primary/5',
                    selectedDate && isSameDay(day, selectedDate) && 'bg-accent-primary/10'
                  )}>
                    {events
                      .filter(e => isSameDay(e.startTime, day) && !e.allDay)
                      .map(event => {
                        const startHour = event.startTime.getHours() + event.startTime.getMinutes() / 60;
                        const endHour = event.endTime.getHours() + event.endTime.getMinutes() / 60;
                        const top = (startHour - hour) * 60;
                        const height = (endHour - startHour) * 60;
                        
                        if (startHour >= hour && startHour < hour + 1) {
                          return (
                            <div
                              key={event.id}
                              className="absolute left-1 right-1 rounded bg-opacity-90 text-[11px] px-1 py-0.5 truncate cursor-pointer hover:z-10 transition-all"
                              style={{ 
                                top: `${event.startTime.getMinutes()}px`,
                                height: `${Math.max(height, 20)}px`,
                                backgroundColor: event.color,
                                color: 'white'
                              }}
                              onClick={() => onDateClick(day)}
                            >
                              {formatTime(event.startTime)} {event.title}
                            </div>
                          );
                        }
                        return null;
                      })}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ============================================
// Day View
// ============================================

function DayView({ currentDate, events, onDateClick, selectedDate, onNavigate }: {
  currentDate: Date;
  events: CalendarEvent[];
  onDateClick: (date: Date) => void;
  selectedDate: Date | null;
  onNavigate: (direction: 'prev' | 'next') => void;
}) {
  const dayEvents = events.filter(e => isSameDay(e.startTime, currentDate) || (e.allDay && isSameDay(e.startTime, currentDate)));
  const allDayEvents = dayEvents.filter(e => e.allDay);
  const timedEvents = dayEvents.filter(e => !e.allDay);

  return (
    <div>
      {/* Header */}
      <div className="p-4 border-b border-border flex items-center justify-between">
        <button onClick={() => onNavigate('prev')} className={cn(btn, btnGhost, btnIcon)} aria-label="Previous day">
          <ChevronLeft className="w-5 h-5" />
        </button>
        <h2 className="text-heading-md font-semibold text-text-primary">
          {isToday(currentDate) ? 'Today' : formatDate(currentDate, true)}
        </h2>
        <button onClick={() => onNavigate('next')} className={cn(btn, btnGhost, btnIcon)} aria-label="Next day">
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      {/* All Day Events */}
      {allDayEvents.length > 0 && (
        <div className="p-4 border-b border-border bg-surface-secondary/50">
          <div className="flex items-center gap-2 mb-2">
            <Sun className="w-4 h-4 text-text-secondary" />
            <span className="text-caption font-medium text-text-secondary">All Day</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {allDayEvents.map(event => (
              <div key={event.id} className="px-3 py-1.5 rounded-lg text-body-sm text-white cursor-pointer" style={{ backgroundColor: event.color }}>
                {event.title}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Time Grid */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse" style={{ minWidth: '500px' }}>
          <tbody>
            {Array.from({ length: 24 }, (_, hour) => {
              const hourEvents = timedEvents.filter(e => {
                const startHour = e.startTime.getHours();
                return startHour === hour;
              });
              return (
                <tr key={hour}>
                  <td className="w-20 p-2 text-right text-caption text-text-secondary border-r border-border sticky left-0 bg-surface z-10">
                    {format(new Date().setHours(hour, 0, 0, 0), 'h a')}
                  </td>
                  <td className="relative min-h-[60px] border-t border-border/50">
                    {hourEvents.map(event => {
                      const startMin = event.startTime.getMinutes();
                      const endHour = event.endTime.getHours();
                      const endMin = event.endTime.getMinutes();
                      const durationHours = endHour - hour + (endMin - startMin) / 60;
                      
                      return (
                        <div
                          key={event.id}
                          className="absolute left-3 right-3 rounded-lg px-3 py-2 text-body-sm text-white cursor-pointer hover:z-10 transition-all shadow-sm"
                          style={{ 
                            top: `${startMin}px`,
                            height: `${durationHours * 60}px`,
                            backgroundColor: event.color,
                            minHeight: '40px'
                          }}
                        >
                          <div className="font-medium truncate">{event.title}</div>
                          <div className="flex items-center gap-1 text-[11px] opacity-90">
                            <Clock className="w-3 h-3" />
                            {formatTime(event.startTime)} - {formatTime(event.endTime)}
                          </div>
                          {event.location && (
                            <div className="flex items-center gap-1 text-[11px] opacity-90 mt-1">
                              <MapPin className="w-3 h-3" />
                              {event.location}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ============================================
// Event List Item
// ============================================

function EventListItem({ event, onEdit, onDelete }: { event: CalendarEvent; onEdit: (event: CalendarEvent) => void; onDelete: (id: string) => void }) {
  return (
    <div className="p-4 hover:bg-surface-secondary/50 transition-colors">
      <div className="flex items-start gap-3">
        <div className="w-3 h-3 rounded-full mt-1.5 flex-shrink-0" style={{ backgroundColor: event.color }} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-body font-medium text-text-primary truncate">{event.title}</h4>
            <div className="flex items-center gap-1">
              <button onClick={() => onEdit(event)} className={cn(btn, btnGhost, btnIcon, 'p-1')} aria-label="Edit">
                <Edit2 className="w-4 h-4" />
              </button>
              <button onClick={() => onDelete(event.id)} className={cn(btn, btnGhost, btnIcon, 'p-1 text-danger')} aria-label="Delete">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
          {event.description && (
            <p className="text-body-sm text-text-secondary mt-1">{event.description}</p>
          )}
          <div className="flex flex-wrap items-center gap-3 mt-2 text-caption text-text-secondary">
            {!event.allDay && (
              <span className="flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                {formatTime(event.startTime)} - {formatTime(event.endTime)}
              </span>
            )}
            {event.allDay && (
              <span className="flex items-center gap-1">
                <Sun className="w-3.5 h-3.5" />
                All day
              </span>
            )}
            {event.location && (
              <span className="flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" />
                {event.location}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}