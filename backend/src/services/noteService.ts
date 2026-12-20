import { Note } from '../models';
import { AppError } from '../utils/AppError';
import { buildPagination } from '../utils/response';

export async function listNotes(userId: string, page: number, limit: number) {
  const [items, total] = await Promise.all([
    Note.find({ userId })
      .sort({ pinned: -1, updatedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Note.countDocuments({ userId }),
  ]);
  return { items, pagination: buildPagination(page, limit, total) };
}

export async function createNote(
  userId: string,
  input: { title?: string; content: string; pinned?: boolean },
) {
  return Note.create({
    userId,
    title: input.title?.trim() || 'Untitled note',
    content: input.content,
    pinned: input.pinned ?? false,
  });
}

export async function updateNote(
  userId: string,
  noteId: string,
  input: { title?: string; content?: string; pinned?: boolean },
) {
  const note = await Note.findOne({ _id: noteId, userId });
  if (!note) throw AppError.notFound('That note could not be found.');

  if (input.title !== undefined) note.title = input.title.trim() || 'Untitled note';
  if (input.content !== undefined) note.content = input.content;
  if (input.pinned !== undefined) note.pinned = input.pinned;
  await note.save();
  return note;
}

export async function deleteNote(userId: string, noteId: string) {
  const note = await Note.findOneAndDelete({ _id: noteId, userId });
  if (!note) throw AppError.notFound('That note could not be found.');
  return note;
}
