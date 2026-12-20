import { getUser } from '../middleware/auth';
import {
  createNote,
  deleteNote,
  listNotes,
  updateNote,
} from '../services/noteService';
import { asyncHandler } from '../utils/asyncHandler';
import { sendPaginated, sendSuccess } from '../utils/response';

export const list = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const { page, limit } = req.query as unknown as { page: number; limit: number };
  const result = await listNotes(user.id, page, limit);
  sendPaginated(res, result.items, result.pagination);
});

export const create = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const note = await createNote(user.id, req.body);
  sendSuccess(res, { note }, 201);
});

export const update = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const note = await updateNote(user.id, req.params.id, req.body);
  sendSuccess(res, { note });
});

export const remove = asyncHandler(async (req, res) => {
  const user = getUser(req);
  await deleteNote(user.id, req.params.id);
  sendSuccess(res, { deleted: true });
});
