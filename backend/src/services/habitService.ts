import { Habit, type IHabit } from '../models';
import { AppError } from '../utils/AppError';
import {
  addDays,
  calculateStreak,
  eachDay,
  startOfWeek,
} from '../utils/date';
import type {
  CreateHabitInput,
  UpdateHabitInput,
} from '../validators/habitValidators';

export function presentHabit(habit: IHabit, today: string, weekStartsOn = 1) {
  const json = habit.toJSON() as Record<string, unknown>;
  const dates = habit.completedDates;
  const steps = calculateStreak(dates, today);
  const weekStart = startOfWeek(today, weekStartsOn);
  const weekEnd = addDays(weekStart, 6);
  const last7Days = eachDay(addDays(today, -6), today).map((date) => ({
    date,
    completed: dates.includes(date),
  }));
  return {
    ...json,
    currentStreak: steps.current,
    bestStreak: steps.best,
    completedToday: dates.includes(today),
    completedThisWeek: dates.filter((date) => date >= weekStart && date <= weekEnd).length,
    last7Days,
  };
}

export async function listHabits(
  userId: string,
  today: string,
  weekStartsOn = 1,
  includeArchived = false,
) {
  const filter: Record<string, unknown> = { userId };
  if (!includeArchived) filter.archived = false;
  const habits = await Habit.find(filter).sort({ order: 1, createdAt: 1 });
  return habits.map((habit) => presentHabit(habit, today, weekStartsOn));
}

async function getOwnedHabit(userId: string, habitId: string) {
  const habit = await Habit.findOne({ _id: habitId, userId });
  if (!habit) throw AppError.notFound('That habit could not be found.');
  return habit;
}

export async function createHabit(userId: string, input: CreateHabitInput) {
  const count = await Habit.countDocuments({ userId });
  return Habit.create({
    userId,
    name: input.name,
    description: input.description ?? '',
    frequency: input.frequency ?? 'daily',
    targetPerWeek: input.targetPerWeek ?? 7,
    category: input.category ?? 'personal',
    order: count + 1,
  });
}

export async function updateHabit(
  userId: string,
  habitId: string,
  input: UpdateHabitInput,
) {
  const habit = await getOwnedHabit(userId, habitId);
  if (input.name !== undefined) habit.name = input.name;
  if (input.description !== undefined) habit.description = input.description;
  if (input.frequency !== undefined) habit.frequency = input.frequency;
  if (input.targetPerWeek !== undefined) habit.targetPerWeek = input.targetPerWeek;
  if (input.category !== undefined) habit.category = input.category;
  if (input.archived !== undefined) habit.archived = input.archived;
  await habit.save();
  return habit;
}

export async function deleteHabit(userId: string, habitId: string) {
  const habit = await Habit.findOneAndDelete({ _id: habitId, userId });
  if (!habit) throw AppError.notFound('That habit could not be found.');
  return habit;
}

export async function toggleHabit(
  userId: string,
  habitId: string,
  date: string,
) {
  const habit = await getOwnedHabit(userId, habitId);
  const has = habit.completedDates.includes(date);
  habit.completedDates = has
    ? habit.completedDates.filter((item) => item !== date)
    : Array.from(new Set([...habit.completedDates, date])).sort();
  await habit.save();
  return habit;
}
