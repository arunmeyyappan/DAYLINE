import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { 
  Plus, Search, Filter, X, ChevronDown, MoreVertical,
  CheckSquare, Flag, Calendar, Tag, Trash2, Edit2,
  ArrowUpDown, Circle, CheckCircle2, AlertCircle
} from 'lucide-react';
import toast from 'react-hot-toast';
import { cn } from '../../utils/cn';
import { formatDate, isOverdue, isDueToday, formatRelativeTime } from '../../utils/date';
import { btn, btnPrimary, btnSecondary, btnGhost, btnSm, btnIcon, input, label, card, badge, badgePrimary, badgeSuccess, badgeWarning, badgeDanger, badgeNeutral, section, pageTitle, pageSubtitle, stack, cluster, animateIn } from '../../components/ui/styles';
import { Task, TaskPriority, TaskStatus, TaskCategory } from '@dayline/shared';

// Demo data
const demoTasks: Task[] = [
  { id: '1', userId: '1', title: 'Review pull request #234', description: 'Check the new authentication flow', status: 'pending', priority: 'high', dueDate: new Date(), tags: ['work', 'review'], projectId: '1', order: 0, source: 'local', reminders: [], createdAt: new Date(), updatedAt: new Date() },
  { id: '2', userId: '1', title: 'Write unit tests for auth module', description: 'Cover login, register, and password reset', status: 'in_progress', priority: 'medium', dueDate: new Date(), tags: ['work', 'testing'], projectId: '1', order: 1, source: 'local', reminders: [], createdAt: new Date(), updatedAt: new Date() },
  { id: '3', userId: '1', title: 'Buy groceries', description: 'Milk, eggs, bread, fruits', status: 'pending', priority: 'low', dueDate: new Date(Date.now() + 86400000), tags: ['personal'], order: 2, source: 'local', reminders: [], createdAt: new Date(), updatedAt: new Date() },
  { id: '4', userId: '1', title: 'Call dentist for appointment', description: 'Schedule cleaning for next month', status: 'pending', priority: 'urgent', dueDate: new Date(Date.now() - 3600000), tags: ['personal', 'health'], order: 3, source: 'local', reminders: [], createdAt: new Date(), updatedAt: new Date() },
  { id: '5', userId: '1', title: 'Read chapter 5 of System Design', description: 'Scalability patterns', status: 'completed', priority: 'medium', dueDate: new Date(), completedAt: new Date(), tags: ['learning'], order: 4, source: 'local', reminders: [], createdAt: new Date(), updatedAt: new Date() },
  { id: '6', userId: '1', title: 'Refactor dashboard components', description: 'Extract reusable widget components', status: 'pending', priority: 'medium', dueDate: new Date(Date.now() + 2 * 86400000), tags: ['work', 'frontend'], projectId: '2', order: 5, source: 'local', reminders: [], createdAt: new Date(), updatedAt: new Date() },
  { id: '7', userId: '1', title: 'Setup monitoring alerts', description: 'Configure CPU and memory thresholds', status: 'pending', priority: 'high', dueDate: new Date(Date.now() + 3 * 86400000), tags: ['work', 'devops'], projectId: '2', order: 6, source: 'local', reminders: [], createdAt: new Date(), updatedAt: new Date() },
];

const projects = [
  { id: '1', name: 'Work', color: '#8B78F6' },
  { id: '2', name: 'DAYLINE Project', color: '#48B88A' },
];

const priorityConfig: Record<TaskPriority, { label: string; icon: React.ComponentType<{ className?: string }>; badge: string }> = {
  low: { label: 'Low', icon: Flag, badge: badgeNeutral },
  medium: { label: 'Medium', icon: Flag, badge: badgeWarning },
  high: { label: 'High', icon: Flag, badge: badgeDanger },
  urgent: { label: 'Urgent', icon: AlertCircle, badge: badgeDanger },
};

const categoryTabs: { id: TaskCategory; label: string; count: number }[] = [
  { id: 'today', label: 'Today', count: 3 },
  { id: 'upcoming', label: 'Upcoming', count: 2 },
  { id: 'overdue', label: 'Overdue', count: 1 },
  { id: 'completed', label: 'Completed', count: 1 },
  { id: 'all', label: 'All', count: 7 },
];

const taskSchema = z.object({
  title: z.string().min(1, 'Title is required').max(200),
  description: z.string().max(5000).optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
  dueDate: z.date().optional(),
  projectId: z.string().optional(),
  tags: z.array(z.string()).default([]),
});

type TaskForm = z.infer<typeof taskSchema>;

export function TasksPage() {
  const [tasks, setTasks] = useState<Task[]>(demoTasks);
  const [activeCategory, setActiveCategory] = useState<TaskCategory>('today');
  const [searchQuery, setSearchQuery] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [sortBy, setSortBy] = useState<'dueDate' | 'priority' | 'createdAt' | 'title'>('dueDate');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  const filteredTasks = tasks
    .filter(task => {
      if (activeCategory === 'today') return isDueToday(task.dueDate) || task.status === 'in_progress';
      if (activeCategory === 'upcoming') return task.dueDate && !isDueToday(task.dueDate) && !isOverdue(task.dueDate) && task.status !== 'completed';
      if (activeCategory === 'overdue') return task.dueDate && isOverdue(task.dueDate) && task.status !== 'completed';
      if (activeCategory === 'completed') return task.status === 'completed';
      return true;
    })
    .filter(task => 
      task.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      task.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      task.tags.some(t => t.toLowerCase().includes(searchQuery.toLowerCase()))
    )
    .sort((a, b) => {
      let aVal: any, bVal: any;
      if (sortBy === 'dueDate') {
        aVal = a.dueDate?.getTime() || Infinity;
        bVal = b.dueDate?.getTime() || Infinity;
      } else if (sortBy === 'priority') {
        const priorityOrder = { urgent: 4, high: 3, medium: 2, low: 1 };
        aVal = priorityOrder[a.priority];
        bVal = priorityOrder[b.priority];
      } else if (sortBy === 'createdAt') {
        aVal = a.createdAt.getTime();
        bVal = b.createdAt.getTime();
      } else {
        aVal = a.title.toLowerCase();
        bVal = b.title.toLowerCase();
      }
      if (sortOrder === 'asc') return aVal > bVal ? 1 : -1;
      return aVal < bVal ? 1 : -1;
    });

  const form = useForm<TaskForm>({
    resolver: zodResolver(taskSchema),
    defaultValues: {
      title: '',
      description: '',
      priority: 'medium',
      dueDate: undefined,
      projectId: undefined,
      tags: [],
    },
  });

  const { register, handleSubmit, reset, setValue, watch, formState: { errors } } = form;
  const watchedTags = watch('tags', []);

  const handleCreate = (data: TaskForm) => {
    const newTask: Task = {
      id: crypto.randomUUID(),
      userId: '1',
      title: data.title,
      description: data.description,
      status: 'pending',
      priority: data.priority,
      dueDate: data.dueDate,
      projectId: data.projectId,
      tags: data.tags,
      reminders: [],
      order: Date.now(),
      source: 'local',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    setTasks(prev => [newTask, ...prev]);
    toast.success('Task created');
    reset();
    setShowCreateModal(false);
  };

  const handleUpdate = (data: TaskForm) => {
    if (!editingTask) return;
    setTasks(prev => prev.map(t => 
      t.id === editingTask.id ? { ...t, ...data, updatedAt: new Date() } : t
    ));
    toast.success('Task updated');
    reset();
    setEditingTask(null);
  };

  const handleDelete = (id: string) => {
    setTasks(prev => prev.filter(t => t.id !== id));
    toast.success('Task deleted');
  };

  const toggleComplete = (task: Task) => {
    setTasks(prev => prev.map(t => 
      t.id === task.id 
        ? { 
            ...t, 
            status: t.status === 'completed' ? 'pending' : 'completed',
            completedAt: t.status === 'completed' ? undefined : new Date(),
            updatedAt: new Date()
          } 
        : t
    ));
  };

  const startEdit = (task: Task) => {
    setEditingTask(task);
    reset({
      title: task.title,
      description: task.description,
      priority: task.priority,
      dueDate: task.dueDate,
      projectId: task.projectId,
      tags: task.tags,
    });
  };

  const addTag = (tag: string) => {
    if (tag && !watchedTags.includes(tag)) {
      setValue('tags', [...watchedTags, tag]);
    }
  };

  const removeTag = (tag: string) => {
    setValue('tags', watchedTags.filter(t => t !== tag));
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className={pageTitle}>Tasks</h1>
          <p className={pageSubtitle}>Manage your tasks and stay organized</p>
        </div>
        <button 
          onClick={() => { reset(); setEditingTask(null); setShowCreateModal(true); }}
          className={cn(btn, btnPrimary)}
        >
          <Plus className="w-4 h-4" />
          Add Task
        </button>
      </div>

      {/* Category Tabs */}
      <div className={cn(card, 'p-2')}>
        <div className="flex gap-1 overflow-x-auto pb-1" role="tablist">
          {categoryTabs.map((tab) => {
            const count = tasks.filter(t => {
              if (tab.id === 'today') return isDueToday(t.dueDate) || t.status === 'in_progress';
              if (tab.id === 'upcoming') return t.dueDate && !isDueToday(t.dueDate) && !isOverdue(t.dueDate) && t.status !== 'completed';
              if (tab.id === 'overdue') return t.dueDate && isOverdue(t.dueDate) && t.status !== 'completed';
              if (tab.id === 'completed') return t.status === 'completed';
              return true;
            }).length;
            
            const isActive = activeCategory === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveCategory(tab.id)}
                role="tab"
                aria-selected={isActive}
                className={cn(
                  'px-3 py-2 rounded-lg text-body-sm font-medium transition-all whitespace-nowrap',
                  isActive
                    ? 'bg-accent-primary/10 text-accent-primary border border-accent-primary/20'
                    : 'text-text-secondary hover:text-text-primary hover:bg-surface-secondary'
                )}
              >
                {tab.label}
                <span className={cn('ml-2 px-1.5 py-0.5 text-[10px] font-semibold rounded-full', isActive ? 'bg-accent-primary/20 text-accent-primary' : 'bg-surface-secondary text-text-secondary')}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Search & Sort */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-text-secondary" />
          <input
            type="search"
            placeholder="Search tasks..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className={cn(input, 'pl-10')}
            aria-label="Search tasks"
          />
        </div>
        <div className="flex items-center gap-2">
          <select
            value={`${sortBy}-${sortOrder}`}
            onChange={e => {
              const [by, order] = e.target.value.split('-');
              setSortBy(by as typeof sortBy);
              setSortOrder(order as typeof sortOrder);
            }}
            className={cn(input, 'w-auto', 'pr-8')}
            aria-label="Sort tasks"
          >
            <option value="dueDate-asc">Due Date ↑</option>
            <option value="dueDate-desc">Due Date ↓</option>
            <option value="priority-desc">Priority ↓</option>
            <option value="priority-asc">Priority ↑</option>
            <option value="createdAt-desc">Created ↓</option>
            <option value="createdAt-asc">Created ↑</option>
            <option value="title-asc">Title A-Z</option>
            <option value="title-desc">Title Z-A</option>
          </select>
        </div>
      </div>

      {/* Task List */}
      <div className={cn(card, 'overflow-hidden')}>
        {filteredTasks.length === 0 ? (
          <EmptyState 
            icon={CheckSquare}
            title="No tasks found"
            description={searchQuery ? 'Try adjusting your search or filters' : 'Create your first task to get started'}
            actionLabel="Add Task"
            onAction={() => setShowCreateModal(true)}
          />
        ) : (
          <div className="divide-y divide-border">
            {filteredTasks.map((task, index) => (
              <TaskItem
                key={task.id}
                task={task}
                index={index}
                onToggle={toggleComplete}
                onEdit={startEdit}
                onDelete={handleDelete}
              />
            ))}
          </div>
        )}
      </div>

      {/* Create/Edit Modal */}
      {(showCreateModal || editingTask) && (
        <TaskModal
          isOpen={showCreateModal || !!editingTask}
          onClose={() => { setShowCreateModal(false); setEditingTask(null); reset(); }}
          title={editingTask ? 'Edit Task' : 'Create Task'}
          onSubmit={editingTask ? handleUpdate : handleCreate}
          form={form}
          errors={errors}
          tags={watchedTags}
          onAddTag={addTag}
          onRemoveTag={removeTag}
          projects={projects}
          isSubmitting={false}
        />
      )}
    </div>
  );
}

// ============================================
// Task Item Component
// ============================================

function TaskItem({ task, index, onToggle, onEdit, onDelete }: { 
  task: Task; 
  index: number;
  onToggle: (task: Task) => void;
  onEdit: (task: Task) => void;
  onDelete: (id: string) => void;
}) {
  const config = priorityConfig[task.priority];
  const isOverdueTask = task.dueDate && isOverdue(task.dueDate) && task.status !== 'completed';
  const isDueTodayTask = task.dueDate && isDueToday(task.dueDate);

  return (
    <div className={cn('p-4 hover:bg-surface-secondary/50 transition-colors', task.status === 'completed' && 'opacity-60')}>
      <div className="flex items-start gap-3">
        {/* Checkbox */}
        <button
          onClick={() => onToggle(task)}
          className={cn(
            'relative w-6 h-6 rounded-lg border-2 flex-shrink-0 mt-0.5 transition-all',
            task.status === 'completed'
              ? 'bg-accent-primary border-accent-primary'
              : 'border-border hover:border-accent-primary/50'
          )}
          aria-label={task.status === 'completed' ? 'Mark incomplete' : 'Mark complete'}
          aria-pressed={task.status === 'completed'}
        >
          {task.status === 'completed' && (
            <CheckCircle2 className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-4 h-4 text-white" />
          )}
        </button>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="flex-1 min-w-0">
              <h3 className={cn(
                'text-body font-medium truncate',
                task.status === 'completed' ? 'line-through text-text-secondary' : 'text-text-primary'
              )}>
                {task.title}
              </h3>
              {task.description && (
                <p className={cn('text-body-sm truncate mt-1', task.status === 'completed' ? 'text-text-secondary/70' : 'text-text-secondary')}>
                  {task.description}
                </p>
              )}
            </div>

            {/* Priority Badge */}
            <span className={cn(config.badge, 'flex-shrink-0')}>
              <config.icon className="w-3 h-3 mr-1" />
              {config.label}
            </span>
          </div>

          {/* Meta */}
          <div className="flex flex-wrap items-center gap-3 mt-2">
            {task.dueDate && (
              <span className={cn(
                'flex items-center gap-1 text-body-sm',
                isOverdueTask ? 'text-danger' : isDueTodayTask ? 'text-warning' : 'text-text-secondary'
              )}>
                <Calendar className="w-3.5 h-3.5" />
                {formatDate(task.dueDate, false)}
                {isOverdueTask && <span className="text-[10px] font-medium">(Overdue)</span>}
                {isDueTodayTask && !isOverdueTask && <span className="text-[10px] font-medium">(Today)</span>}
              </span>
            )}
            {task.projectId && (
              <span className="flex items-center gap-1 text-body-sm text-text-secondary">
                <Tag className="w-3.5 h-3.5" />
                {projects.find(p => p.id === task.projectId)?.name}
              </span>
            )}
            {task.tags.length > 0 && (
              <span className="flex items-center gap-1 text-body-sm text-text-secondary">
                <Tag className="w-3.5 h-3.5" />
                {task.tags.slice(0, 2).join(', ')}
                {task.tags.length > 2 && <span>+{task.tags.length - 2}</span>}
              </span>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1">
          <button onClick={() => onEdit(task)} className={cn(btn, btnGhost, btnIcon, 'p-1.5')} aria-label="Edit task">
            <Edit2 className="w-4 h-4" />
          </button>
          <button onClick={() => onDelete(task.id)} className={cn(btn, btnGhost, btnIcon, 'p-1.5 text-danger hover:text-danger')} aria-label="Delete task">
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

// ============================================
// Task Modal Component
// ============================================

function TaskModal({ 
  isOpen, 
  onClose, 
  title, 
  onSubmit, 
  form, 
  errors, 
  tags, 
  onAddTag, 
  onRemoveTag, 
  projects,
  isSubmitting 
}: { 
  isOpen: boolean;
  onClose: () => void;
  title: string;
  onSubmit: (data: TaskForm) => void;
  form: ReturnType<typeof useForm<TaskForm>>;
  errors: any;
  tags: string[];
  onAddTag: (tag: string) => void;
  onRemoveTag: (tag: string) => void;
  projects: Array<{ id: string; name: string; color: string }>;
  isSubmitting: boolean;
}) {
  const { register, handleSubmit, control, watch, setValue } = form;
  const [newTag, setNewTag] = useState('');

  if (!isOpen) return null;

  const handleTagKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && newTag.trim()) {
      e.preventDefault();
      onAddTag(newTag.trim());
      setNewTag('');
    }
    if (e.key === 'Escape') {
      setNewTag('');
    }
  };

  return (
    <div className="fixed inset-0 z-[var(--z-modal)] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
      <div className={cn(card, 'w-full max-w-2xl max-h-[90vh] overflow-y-auto animate-scale-in')}>
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-border sticky top-0 bg-surface z-10">
          <h2 className="text-heading-md font-semibold text-text-primary">{title}</h2>
          <button onClick={onClose} className={cn(btn, btnGhost, btnIcon)} aria-label="Close">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit(onSubmit)} className="p-4 space-y-5">
          {/* Title */}
          <div>
            <label htmlFor="title" className={label}>Title *</label>
            <input
              {...register('title')}
              id="title"
              type="text"
              placeholder="What needs to be done?"
              className={cn(input, errors.title && 'border-danger')}
              autoFocus
            />
            {errors.title && <p className="mt-1 text-sm text-danger">{errors.title.message}</p>}
          </div>

          {/* Description */}
          <div>
            <label htmlFor="description" className={label}>Description</label>
            <textarea
              {...register('description')}
              id="description"
              rows={3}
              placeholder="Add details..."
              className={cn(input, 'resize-y min-h-[80px]')}
            />
          </div>

          {/* Priority & Due Date */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={label}>Priority</label>
              <select {...register('priority')} className={input}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
            <div>
              <label className={label}>Due Date</label>
              <input
                {...register('dueDate', { valueAsDate: true })}
                type="date"
                className={input}
              />
            </div>
          </div>

          {/* Project */}
          <div>
            <label className={label}>Project</label>
            <select {...register('projectId')} className={input}>
              <option value="">None</option>
              {projects.map(p => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>

          {/* Tags */}
          <div>
            <label className={label}>Tags</label>
            <div className="flex flex-wrap gap-2 mb-2">
              {tags.map(tag => (
                <span key={tag} className={cn(badge, badgePrimary, 'flex items-center gap-1')}>
                  {tag}
                  <button onClick={() => onRemoveTag(tag)} className="ml-1 p-0.5 hover:bg-white/20 rounded" aria-label={`Remove ${tag}`}>
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newTag}
                onChange={e => setNewTag(e.target.value)}
                onKeyDown={handleTagKeyDown}
                placeholder="Add tag (press Enter)"
                className={cn(input, 'flex-1')}
              />
            </div>
          </div>

          {/* Submit */}
          <div className="flex justify-end gap-3 pt-4 border-t border-border">
            <button type="button" onClick={onClose} className={cn(btn, btnSecondary)}>Cancel</button>
            <button type="submit" disabled={isSubmitting} className={cn(btn, btnPrimary)}>
              {isSubmitting ? 'Saving...' : title === 'Edit Task' ? 'Save Changes' : 'Create Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ============================================
// Empty State Component
// ============================================

function EmptyState({ icon: Icon, title, description, actionLabel, onAction }: { 
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
      <Icon className="w-16 h-16 text-text-secondary/50 mb-4" />
      <h3 className="text-heading-sm font-medium text-text-primary mb-1">{title}</h3>
      <p className="text-body text-text-secondary max-w-sm mb-6">{description}</p>
      <button onClick={onAction} className={cn(btn, btnPrimary)}>
        <Plus className="w-4 h-4" />
        {actionLabel}
      </button>
    </div>
  );
}