import { getUser } from '../middleware/auth';
import {
  createHabit,
  deleteHabit,
  listHabits,
  presentHabit,
  toggleHabit,
  updateHabit,
} from '../services/habitService';
import { getSettings } from '../services/settingsService';
import { localDateString } from '../utils/date';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/response';
import type {
  CreateHabitInput,
  HabitListQuery,
  UpdateHabitInput,
} from '../validators/habitValidators';

export const list = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const query = req.query as unknown as HabitListQuery;
  const today = query.today ?? localDateString(new Date(), user.timezone);
  const settings = await getSettings(user.id);
  const habits = await listHabits(
    user.id,
    today,
    settings.weekStartsOn,
    Boolean(query.includeArchived),
  );
  sendSuccess(res, { habits, today });
});

export const create = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const habit = await createHabit(user.id, req.body as CreateHabitInput);
  const today = localDateString(new Date(), user.timezone);
  const settings = await getSettings(user.id);
  sendSuccess(res, { habit: presentHabit(habit, today, settings.weekStartsOn) }, 201);
});

export const update = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const habit = await updateHabit(
    user.id,
    req.params.id,
    req.body as UpdateHabitInput,
  );
  const today = localDateString(new Date(), user.timezone);
  const settings = await getSettings(user.id);
  sendSuccess(res, { habit: presentHabit(habit, today, settings.weekStartsOn) });
});

export const remove = asyncHandler(async (req, res) => {
  const user = getUser(req);
  await deleteHabit(user.id, req.params.id);
  sendSuccess(res, { deleted: true });
});

export const toggle = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const habit = await toggleHabit(
    user.id,
    req.params.id,
    (req.body as { date: string }).date,
  );
  const settings = await getSettings(user.id);
  sendSuccess(res, {
    habit: presentHabit(habit, (req.body as { date: string }).date, settings.weekStartsOn),
  });
});
