import { useState, type FormEvent } from 'react';
import toast from 'react-hot-toast';
import { Check, FolderKanban, Pencil, Plus, Trash2, X } from 'lucide-react';
import { Dialog } from '../ui/Dialog';
import { Button } from '../ui/Button';
import { Field, Input } from '../ui/Form';
import { PROJECT_COLORS } from '../../lib/constants';
import { getErrorMessage } from '../../lib/api';
import { cn } from '../../lib/utils';
import {
  useCreateProject,
  useDeleteProject,
  useProjects,
  useUpdateProject,
} from '../../hooks/queries';
import { Skeleton } from '../ui/Skeleton';
import { EmptyState } from '../ui/EmptyState';

interface ProjectManagerDialogProps {
  open: boolean;
  onClose: () => void;
}

export function ProjectManagerDialog({ open, onClose }: ProjectManagerDialogProps) {
  const { data: projects = [], isLoading, isError, refetch } = useProjects();
  const createProject = useCreateProject();
  const updateProject = useUpdateProject();
  const deleteProject = useDeleteProject();

  const [name, setName] = useState('');
  const [color, setColor] = useState(PROJECT_COLORS[0]);
  const [nameError, setNameError] = useState<string | undefined>();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editColor, setEditColor] = useState(PROJECT_COLORS[0]);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const reset = () => {
    setName('');
    setColor(PROJECT_COLORS[0]);
    setNameError(undefined);
    setEditingId(null);
    setDeleteId(null);
  };

  const close = () => {
    reset();
    onClose();
  };

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setNameError('Give your project a name.');
      return;
    }
    try {
      await createProject.mutateAsync({ name: trimmed, color });
      setName('');
      setNameError(undefined);
      setColor(PROJECT_COLORS[(PROJECT_COLORS.indexOf(color) + 1) % PROJECT_COLORS.length]);
      toast.success('Project created.');
    } catch (error) {
      setNameError(getErrorMessage(error));
    }
  };

  const startEdit = (id: string, currentName: string, currentColor: string) => {
    setEditingId(id);
    setEditName(currentName);
    setEditColor(currentColor);
    setDeleteId(null);
  };

  const saveEdit = async (id: string) => {
    const trimmed = editName.trim();
    if (!trimmed) {
      toast.error('Project name cannot be empty.');
      return;
    }
    try {
      await updateProject.mutateAsync({ id, name: trimmed, color: editColor });
      setEditingId(null);
      toast.success('Project updated.');
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteProject.mutateAsync(id);
      setDeleteId(null);
      if (editingId === id) setEditingId(null);
      toast.success('Project deleted. Its tasks were kept and unassigned.');
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      title="Projects"
      description="Group related tasks into projects. Deleting a project never deletes its tasks."
      icon={<FolderKanban className="h-5 w-5" />}
      size="md"
    >
      <form onSubmit={handleCreate} noValidate className="rounded-2xl border border-line bg-surface2/40 p-4">
        <Field label="New project" htmlFor="project-name" error={nameError}>
          <Input
            id="project-name"
            placeholder="e.g. Website redesign"
            value={name}
            maxLength={60}
            aria-invalid={Boolean(nameError)}
            onChange={(event) => {
              setName(event.target.value);
              if (nameError) setNameError(undefined);
            }}
          />
        </Field>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5" role="radiogroup" aria-label="Project colour">
            {PROJECT_COLORS.map((swatch) => (
              <button
                key={swatch}
                type="button"
                role="radio"
                aria-checked={color === swatch}
                aria-label={`Colour ${swatch}`}
                onClick={() => setColor(swatch)}
                className={cn(
                  'grid h-7 w-7 place-items-center rounded-full transition-transform hover:scale-110',
                  color === swatch && 'ring-2 ring-accent ring-offset-2 ring-offset-surface',
                )}
                style={{ backgroundColor: swatch }}
              >
                {color === swatch ? (
                  <Check className="h-3.5 w-3.5 text-white" strokeWidth={3} aria-hidden="true" />
                ) : null}
              </button>
            ))}
          </div>
          <Button type="submit" size="sm" loading={createProject.isPending} disabled={!name.trim()}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add project
          </Button>
        </div>
      </form>

      <div className="mt-5 space-y-2.5">
        {isLoading ? (
          <>
            <Skeleton className="h-16 rounded-2xl" />
            <Skeleton className="h-16 rounded-2xl" />
          </>
        ) : isError ? (
          <div className="rounded-2xl border border-danger/25 bg-danger/10 p-4 text-center">
            <p className="text-[13px] text-danger">Could not load projects.</p>
            <Button variant="ghost" size="sm" className="mt-2" onClick={() => void refetch()}>
              Try again
            </Button>
          </div>
        ) : projects.length === 0 ? (
          <EmptyState
            compact
            icon={FolderKanban}
            title="No projects yet"
            description="Create your first project above to start grouping tasks."
          />
        ) : (
          projects.map((project) => {
            const editing = editingId === project.id;
            const confirming = deleteId === project.id;
            return (
              <div
                key={project.id}
                className="rounded-2xl border border-line bg-surface p-3.5 transition-colors hover:border-line-strong"
              >
                {editing ? (
                  <div className="space-y-3">
                    <Input
                      aria-label={`Rename project ${project.name}`}
                      value={editName}
                      maxLength={60}
                      onChange={(event) => setEditName(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                          event.preventDefault();
                          void saveEdit(project.id);
                        }
                      }}
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        {PROJECT_COLORS.map((swatch) => (
                          <button
                            key={swatch}
                            type="button"
                            aria-label={`Set colour ${swatch}`}
                            aria-pressed={editColor === swatch}
                            onClick={() => setEditColor(swatch)}
                            className={cn(
                              'h-6 w-6 rounded-full transition-transform hover:scale-110',
                              editColor === swatch && 'ring-2 ring-accent ring-offset-2 ring-offset-surface',
                            )}
                            style={{ backgroundColor: swatch }}
                          />
                        ))}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setEditingId(null)}
                          disabled={updateProject.isPending}
                        >
                          Cancel
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => void saveEdit(project.id)}
                          loading={updateProject.isPending}
                        >
                          Save
                        </Button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-3">
                    <span
                      aria-hidden="true"
                      className="h-9 w-9 shrink-0 rounded-xl"
                      style={{ backgroundColor: `${project.color}22`, border: `1px solid ${project.color}55` }}
                    >
                      <span
                        className="mx-auto mt-[13px] block h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: project.color }}
                      />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-ink">{project.name}</p>
                      <p className="mt-0.5 text-[11.5px] text-muted">
                        {project.pendingCount} pending · {project.completedCount} completed
                      </p>
                    </div>

                    {confirming ? (
                      <div className="flex items-center gap-1">
                        <span className="mr-1 hidden text-[11.5px] font-medium text-danger sm:inline">
                          Delete project?
                        </span>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setDeleteId(null)}
                          disabled={deleteProject.isPending}
                        >
                          No
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => void handleDelete(project.id)}
                          loading={deleteProject.isPending}
                        >
                          Delete
                        </Button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          aria-label={`Edit project ${project.name}`}
                          title="Edit project"
                          onClick={() => startEdit(project.id, project.name, project.color)}
                          className="grid h-8 w-8 place-items-center rounded-lg text-muted transition-colors hover:bg-surface2 hover:text-ink"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete project ${project.name}`}
                          title="Delete project"
                          onClick={() => setDeleteId(project.id)}
                          className="grid h-8 w-8 place-items-center rounded-lg text-muted transition-colors hover:bg-danger/10 hover:text-danger"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
        {projects.length > 0 ? (
          <p className="flex items-center gap-1.5 pt-1 text-[11.5px] text-muted">
            <X className="h-3 w-3 rotate-45 opacity-0" aria-hidden="true" />
            {projects.length} project{projects.length === 1 ? '' : 's'} in your workspace
          </p>
        ) : null}
      </div>
    </Dialog>
  );
}
