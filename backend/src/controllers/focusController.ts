import { getUser } from '../middleware/auth';
import {
  cancelSession,
  completeSession,
  getActiveSession,
  getFocusStats,
  listSessions,
  pauseSession,
  resumeSession,
  startSession,
  updateSessionNote,
} from '../services/focusService';
import { asyncHandler } from '../utils/asyncHandler';
import { sendPaginated, sendSuccess } from '../utils/response';
import type { StartFocusInput } from '../validators/focusValidators';

export const active = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const result = await getActiveSession(user.id, user.timezone);
  sendSuccess(res, { active: result });
});

export const start = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const result = await startSession(
    user.id,
    user.timezone,
    req.body as StartFocusInput,
  );
  sendSuccess(res, { active: result }, 201);
});

export const pause = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const result = await pauseSession(user.id, req.params.id);
  sendSuccess(res, { active: result });
});

export const resume = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const result = await resumeSession(user.id, req.params.id);
  sendSuccess(res, { active: result });
});

export const complete = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const result = await completeSession(user.id, req.params.id, user.timezone);
  sendSuccess(res, result);
});

export const cancel = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const session = await cancelSession(user.id, req.params.id);
  sendSuccess(res, { session });
});

export const saveNote = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const { note } = req.body as { note: string };
  const session = await updateSessionNote(user.id, req.params.id, note);
  sendSuccess(res, { session });
});

export const history = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const query = req.query as unknown as {
    page: number;
    limit: number;
    type?: string;
    status?: string;
    from?: string;
    to?: string;
  };
  const result = await listSessions(user.id, query);
  sendPaginated(res, result.items, result.pagination);
});

export const stats = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const { today } = req.query as unknown as { today: string };
  const result = await getFocusStats(user.id, user.timezone, today);
  sendSuccess(res, result);
});
