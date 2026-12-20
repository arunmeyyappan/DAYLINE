import { useEffect, useState, type FormEvent } from 'react';
import toast from 'react-hot-toast';
import { Pin, StickyNote } from 'lucide-react';
import { Dialog } from '../ui/Dialog';
import { Button } from '../ui/Button';
import { Field, Input, Switch, Textarea } from '../ui/Form';
import { getErrorMessage, getFieldErrors } from '../../lib/api';
import { useCreateNote, useUpdateNote } from '../../hooks/queries';
import type { Note } from '../../types';

interface NoteDialogProps {
  open: boolean;
  onClose: () => void;
  note?: Note | null;
}

export function NoteDialog({ open, onClose, note }: NoteDialogProps) {
  const editing = Boolean(note);
  const createNote = useCreateNote();
  const updateNote = useUpdateNote();

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [pinned, setPinned] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setTitle(note?.title ?? '');
    setContent(note?.content ?? '');
    setPinned(note?.pinned ?? false);
    setErrors({});
    setFormError(null);
  }, [open, note]);

  const saving = createNote.isPending || updateNote.isPending;

  const handleSubmit = async (event?: FormEvent) => {
    event?.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (!content.trim()) nextErrors.content = 'Write something first.';
    if (content.length > 10000) nextErrors.content = 'Notes can be at most 10,000 characters.';
    if (title.length > 120) nextErrors.title = 'Keep the title under 120 characters.';
    setErrors(nextErrors);
    setFormError(null);
    if (Object.keys(nextErrors).length > 0) return;

    const payload = {
      title: title.trim(),
      content: content.trim(),
      pinned,
    };

    try {
      if (note) {
        await updateNote.mutateAsync({ id: note.id, ...payload });
        toast.success('Note updated.');
      } else {
        await createNote.mutateAsync(payload);
        toast.success('Note saved.');
      }
      onClose();
    } catch (error) {
      const fieldErrors = getFieldErrors(error);
      if (fieldErrors.length > 0) {
        setErrors(Object.fromEntries(fieldErrors.map((field) => [field.path, field.message])));
      } else {
        setFormError(getErrorMessage(error));
      }
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={editing ? 'Edit note' : 'New note'}
      description="Quick thoughts, meeting notes or reminders for later."
      icon={<StickyNote className="h-5 w-5" />}
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={() => void handleSubmit()} loading={saving}>
            {editing ? 'Save note' : 'Save note'}
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4 pt-1">
        {formError ? (
          <div
            role="alert"
            className="rounded-xl border border-danger/25 bg-danger/10 px-3.5 py-3 text-[13px] font-medium leading-relaxed text-danger"
          >
            {formError}
          </div>
        ) : null}

        <Field label="Title" htmlFor="note-title" error={errors.title} hint="Optional — a short label helps you scan notes later.">
          <Input
            id="note-title"
            placeholder="e.g. Ideas for Monday's stand-up"
            value={title}
            maxLength={120}
            aria-invalid={Boolean(errors.title)}
            onChange={(event) => setTitle(event.target.value)}
          />
        </Field>

        <Field label="Note" htmlFor="note-content" error={errors.content} required>
          <Textarea
            id="note-content"
            placeholder="Write it down before it slips away…"
            value={content}
            rows={6}
            maxLength={10000}
            aria-invalid={Boolean(errors.content)}
            autoFocus
            onChange={(event) => setContent(event.target.value)}
          />
        </Field>

        <div className="flex items-center justify-between gap-4 rounded-xl border border-line bg-surface2/40 px-3.5 py-3">
          <div className="flex items-center gap-2 text-[13px] text-muted">
            <Pin className="h-4 w-4 text-accent" aria-hidden="true" />
            Pinned notes stay at the top of the list.
          </div>
          <Switch checked={pinned} onCheckedChange={setPinned} label="Pin this note" />
        </div>
      </form>
    </Dialog>
  );
}
