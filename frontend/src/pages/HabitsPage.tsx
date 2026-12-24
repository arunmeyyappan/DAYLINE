import { useState, type FormEvent } from 'react';
import toast from 'react-hot-toast';
import { Check, Flame, Plus, Repeat, Target, Trash2 } from 'lucide-react';
import { PageHeader } from '../components/ui/PageHeader';
import { Button } from '../components/ui/Button';
import { Field, Input, Select } from '../components/ui/Form';
import { Badge } from '../components/ui/Badge';
import { EmptyState } from '../components/ui/EmptyState';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { SkeletonList } from '../components/ui/Skeleton';
import { useNow } from '../hooks/useNow';
import { useCreateHabit, useDeleteHabit, useHabits, useToggleHabit } from '../hooks/queries';
import { CATEGORY_OPTIONS, CATEGORY_META } from '../lib/constants';
import { toDateKey } from '../lib/dates';
import { getErrorMessage } from '../lib/api';
import { cn } from '../lib/utils';
import type { Habit, TaskCategory } from '../types';

const FREQUENCY_LABELS: Record<Habit['frequency'], string> = {
  daily: 'Daily',
  weekdays: 'Weekdays',
  weekly: 'Weekly',
};

export default function HabitsPage() {
  const now = useNow(60_000);
  const today = toDateKey(new Date(now));
  const habitsQuery = useHabits(today);
  const createHabit = useCreateHabit();
  const toggleHabit = useToggleHabit();
  const deleteHabit = useDeleteHabit();

  const [name, setName] = useState('');
  const [frequency, setFrequency] = useState<Habit['frequency']>('daily');
  const [targetPerWeek, setTargetPerWeek] = useState('7');
  const [category, setCategory] = useState<TaskCategory>('personal');
  const [error, setError] = useState<string | null>(null);
  const [habitToDelete, setHabitToDelete] = useState<Habit | null>(null);

  const habits = habitsQuery.data?.habits ?? [];

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Give the habit a name.');
      return;
    }
    setError(null);
    try {
      await createHabit.mutateAsync({
        name: trimmed,
        frequency,
        targetPerWeek: Number(targetPerWeek),
        category,
      });
      setName('');
      toast.success('Habit added.');
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const toggle = async (habit: Habit, date: string) => {
    try {
      await toggleHabit.mutateAsync({ id: habit.id, date });
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleDelete = async () => {
    if (!habitToDelete) return;
    try {
      await deleteHabit.mutateAsync(habitToDelete.id);
      toast.success('Habit deleted.');
      setHabitToDelete(null);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Habits"
        title="Daily Habits"
        subtitle="Small, repeatable actions that build momentum — mark them off day by day."
      />

      <form onSubmit={handleCreate} noValidate className="card mb-5 p-4 sm:p-5">
        <p className="flex items-center gap-2 text-[13px] font-semibold text-ink">
          <Plus className="h-4 w-4 text-accent" aria-hidden="true" />
          New habit
        </p>
        {error ? (
          <p role="alert" className="mt-2 text-[12.5px] font-medium text-danger">
            {error}
          </p>
        ) : null}
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="sm:col-span-2">
            <Field label="Name" htmlFor="habit-name">
              <Input
                id="habit-name"
                placeholder="e.g. Read 10 pages"
                value={name}
                maxLength={120}
                onChange={(event) => setName(event.target.value)}
              />
            </Field>
          </div>
          <Field label="Frequency" htmlFor="habit-frequency">
            <Select
              id="habit-frequency"
              value={frequency}
              onChange={(event) => setFrequency(event.target.value as Habit['frequency'])}
            >
              <option value="daily">Daily</option>
              <option value="weekdays">Weekdays</option>
              <option value="weekly">Weekly</option>
            </Select>
          </Field>
          <Field label="Target / week" htmlFor="habit-target">
            <Select
              id="habit-target"
              value={targetPerWeek}
              onChange={(event) => setTargetPerWeek(event.target.value)}
            >
              {[1, 2, 3, 4, 5, 6, 7].map((value) => (
                <option key={value} value={value}>
                  {value} day{value === 1 ? '' : 's'}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Category" htmlFor="habit-category">
            <Select
              id="habit-category"
              value={category}
              onChange={(event) => setCategory(event.target.value as TaskCategory)}
            >
              {CATEGORY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="mt-3 flex justify-end">
          <Button type="submit" loading={createHabit.isPending}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add habit
          </Button>
        </div>
      </form>

      {habitsQuery.isLoading ? (
        <SkeletonList rows={3} />
      ) : habits.length === 0 ? (
        <EmptyState
          icon={Repeat}
          title="No habits yet"
          description="Add a habit above and check in each day to build a streak."
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {habits.map((habit) => {
            const meta = CATEGORY_META[habit.category];
            const percent = Math.min(
              100,
              Math.round((habit.completedThisWeek / Math.max(1, habit.targetPerWeek)) * 100),
            );
            return (
              <article key={habit.id} className="card p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="break-words text-[14.5px] font-semibold text-ink">
                      {habit.name}
                    </h2>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <Badge tone="outline" dotColor={meta.color}>
                        {meta.label}
                      </Badge>
                      <Badge tone="accent">{FREQUENCY_LABELS[habit.frequency]}</Badge>
                      <Badge tone={habit.currentStreak > 0 ? 'success' : 'neutral'}>
                        <Flame className="h-3 w-3" aria-hidden="true" />
                        {habit.currentStreak} day streak
                      </Badge>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setHabitToDelete(habit)}
                    aria-label={`Delete habit: ${habit.name}`}
                    className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-danger/10 hover:text-danger"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                <div className="mt-4 flex items-center justify-between gap-3">
                  <p className="flex items-center gap-1.5 text-[12px] text-muted">
                    <Target className="h-3.5 w-3.5" aria-hidden="true" />
                    {habit.completedThisWeek} of {habit.targetPerWeek} this week
                  </p>
                  <span className="tnum text-[12px] font-semibold text-accent">{percent}%</span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface2">
                  <div
                    className="h-full rounded-full bg-accent transition-all duration-500"
                    style={{ width: `${percent}%` }}
                  />
                </div>

                <div className="mt-4 flex items-center justify-between gap-2">
                  <div className="flex gap-1.5">
                    {habit.last7Days.map((day) => (
                      <button
                        key={day.date}
                        type="button"
                        onClick={() => void toggle(habit, day.date)}
                        aria-label={`${day.completed ? 'Unmark' : 'Mark'} ${habit.name} for ${day.date}`}
                        aria-pressed={day.completed}
                        title={day.date}
                        className={cn(
                          'grid h-8 w-8 place-items-center rounded-lg border text-[10px] font-semibold transition-colors',
                          day.completed
                            ? 'border-accent bg-accent text-white dark:text-[#0d0b1a]'
                            : 'border-line bg-surface2/40 text-muted hover:border-accent/50',
                        )}
                      >
                        {day.completed ? (
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          day.date.slice(8)
                        )}
                      </button>
                    ))}
                  </div>
                  <Button
                    size="sm"
                    variant={habit.completedToday ? 'secondary' : 'primary'}
                    loading={toggleHabit.isPending}
                    onClick={() => void toggle(habit, today)}
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    {habit.completedToday ? 'Done today' : 'Check in'}
                  </Button>
                </div>
                <p className="mt-2.5 text-[11px] text-muted">
                  Best streak: {habit.bestStreak} day{habit.bestStreak === 1 ? '' : 's'}
                </p>
              </article>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(habitToDelete)}
        onClose={() => setHabitToDelete(null)}
        onConfirm={() => void handleDelete()}
        title="Delete this habit?"
        description={
          habitToDelete
            ? `"${habitToDelete.name}" and its check-in history will be permanently removed.`
            : 'This habit will be permanently removed.'
        }
        confirmLabel="Delete habit"
        loading={deleteHabit.isPending}
      />
    </div>
  );
}
