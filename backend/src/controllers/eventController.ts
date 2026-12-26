import { getUser } from '../middleware/auth';
import {
  createEvent,
  deleteEvent,
  exportEventsIcs,
  getEvent,
  importEventsIcs,
  listEvents,
  updateEvent,
} from '../services/eventService';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/response';
import type {
  CreateEventInput,
  UpdateEventInput,
} from '../validators/eventValidators';

export const list = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const { from, to } = req.query as unknown as { from: string; to: string };
  const events = await listEvents(user.id, from, to);
  sendSuccess(res, { events, range: { from, to } });
});

export const create = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const event = await createEvent(
    user.id,
    req.body as CreateEventInput,
    user.timezone,
  );
  sendSuccess(res, { event }, 201);
});

export const getOne = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const event = await getEvent(user.id, req.params.id);
  sendSuccess(res, { event });
});

export const update = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const event = await updateEvent(
    user.id,
    req.params.id,
    req.body as UpdateEventInput,
    user.timezone,
  );
  sendSuccess(res, { event });
});

export const remove = asyncHandler(async (req, res) => {
  const user = getUser(req);
  await deleteEvent(user.id, req.params.id, user.timezone);
  sendSuccess(res, { deleted: true });
});

export const exportIcs = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const ics = await exportEventsIcs(user.id);
  res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="dayline-events.ics"');
  res.send(ics);
});

export const importIcs = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const { ics } = req.body as { ics: string };
  const result = await importEventsIcs(user.id, ics, user.timezone);
  sendSuccess(res, result);
});
