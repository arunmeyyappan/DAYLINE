import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  LayoutGrid,
  RotateCcw,
  GripVertical,
} from 'lucide-react';
import { Dialog } from '../ui/Dialog';
import { Button } from '../ui/Button';
import { Switch, Select } from '../ui/Form';
import { DEFAULT_WIDGETS, WIDGET_META, WIDGET_SIZE_OPTIONS } from '../../lib/constants';
import { getErrorMessage } from '../../lib/api';
import { cn } from '../../lib/utils';
import { useUpdateSettings } from '../../hooks/queries';
import { useAuthStore } from '../../stores/authStore';
import type { DashboardWidgetPreference, WidgetId, WidgetSize } from '../../types';

interface CustomizeDashboardDialogProps {
  open: boolean;
  onClose: () => void;
}

function orderedFromSettings(saved: DashboardWidgetPreference[] | undefined): DashboardWidgetPreference[] {
  const source = saved && saved.length > 0 ? saved : DEFAULT_WIDGETS;
  const seen = new Set<WidgetId>();
  const cleaned: DashboardWidgetPreference[] = [];
  for (const widget of [...source].sort((a, b) => a.order - b.order)) {
    if (seen.has(widget.id) || !(widget.id in WIDGET_META)) continue;
    seen.add(widget.id);
    cleaned.push({ ...widget });
  }
  for (const fallback of DEFAULT_WIDGETS) {
    if (!seen.has(fallback.id)) cleaned.push({ ...fallback });
  }
  return cleaned.map((widget, index) => ({ ...widget, order: index }));
}

export function CustomizeDashboardDialog({ open, onClose }: CustomizeDashboardDialogProps) {
  const settings = useAuthStore((state) => state.settings);
  const updateSettings = useUpdateSettings();
  const [draft, setDraft] = useState<DashboardWidgetPreference[]>(() =>
    orderedFromSettings(settings?.dashboardWidgets),
  );

  useEffect(() => {
    if (open) {
      setDraft(orderedFromSettings(useAuthStore.getState().settings?.dashboardWidgets));
    }
  }, [open]);

  const visibleCount = useMemo(() => draft.filter((widget) => widget.visible).length, [draft]);

  const move = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= draft.length) return;
    setDraft((prev) => {
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next.map((widget, order) => ({ ...widget, order }));
    });
  };

  const toggle = (id: WidgetId, visible: boolean) => {
    setDraft((prev) =>
      prev.map((widget) => (widget.id === id ? { ...widget, visible } : widget)),
    );
  };

  const setSize = (id: WidgetId, size: WidgetSize) => {
    setDraft((prev) =>
      prev.map((widget) => (widget.id === id ? { ...widget, size } : widget)),
    );
  };

  const handleReset = () => {
    setDraft(DEFAULT_WIDGETS.map((widget) => ({ ...widget })));
  };

  const handleSave = async () => {
    if (visibleCount === 0) {
      toast.error('Keep at least one widget visible.');
      return;
    }
    try {
      await updateSettings.mutateAsync({
        dashboardWidgets: draft.map((widget, index) => ({
          id: widget.id,
          visible: widget.visible,
          order: index,
          size: widget.size ?? 'medium',
        })),
      });
      toast.success('Dashboard layout saved.');
      onClose();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Customize dashboard"
      description="Choose what appears on your Overview and the order it shows up in. Saved to your account."
      icon={<LayoutGrid className="h-5 w-5" />}
      size="md"
      footer={
        <>
          <Button
            variant="ghost"
            onClick={handleReset}
            className="sm:mr-auto"
            disabled={updateSettings.isPending}
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Reset layout
          </Button>
          <Button variant="secondary" onClick={onClose} disabled={updateSettings.isPending}>
            Cancel
          </Button>
          <Button
            onClick={() => void handleSave()}
            loading={updateSettings.isPending}
            disabled={visibleCount === 0}
          >
            Save layout
          </Button>
        </>
      }
    >
      <div className="space-y-2 pt-1">
        {draft.map((widget, index) => {
          const meta = WIDGET_META[widget.id];
          return (
            <div
              key={widget.id}
              className={cn(
                'flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 transition-colors',
                !widget.visible && 'bg-surface2/40',
              )}
            >
              <GripVertical className="hidden h-4 w-4 shrink-0 text-muted/50 sm:block" aria-hidden="true" />
              <div className="flex shrink-0 flex-col gap-0.5">
                <button
                  type="button"
                  onClick={() => move(index, -1)}
                  disabled={index === 0}
                  aria-label={`Move ${meta.label} up`}
                  className="grid h-6 w-7 place-items-center rounded-md text-muted transition-colors hover:bg-surface2 hover:text-ink disabled:pointer-events-none disabled:opacity-30"
                >
                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => move(index, 1)}
                  disabled={index === draft.length - 1}
                  aria-label={`Move ${meta.label} down`}
                  className="grid h-6 w-7 place-items-center rounded-md text-muted transition-colors hover:bg-surface2 hover:text-ink disabled:pointer-events-none disabled:opacity-30"
                >
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 text-[13.5px] font-semibold text-ink">
                  {meta.label}
                  <span className="rounded-md bg-surface2 px-1.5 py-0.5 text-[10px] font-medium text-muted">
                    #{index + 1}
                  </span>
                </p>
                <p className="mt-0.5 text-[12px] leading-snug text-muted">{meta.description}</p>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <span
                  className={cn(
                    'hidden items-center gap-1 text-[11px] font-medium sm:inline-flex',
                    widget.visible ? 'text-accent' : 'text-muted',
                  )}
                >
                  {widget.visible ? (
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {widget.visible ? 'Shown' : 'Hidden'}
                </span>
                <Switch
                  checked={widget.visible}
                  onCheckedChange={(checked) => toggle(widget.id, checked)}
                  label={`${widget.visible ? 'Hide' : 'Show'} ${meta.label}`}
                />
                <Select
                  value={widget.size ?? 'medium'}
                  onChange={(e) => setSize(widget.id, e.target.value as WidgetSize)}
                  className="w-32"
                  aria-label={`${meta.label} size`}
                >
                  {WIDGET_SIZE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
          );
        })}
        <p className="pt-1 text-[11.5px] text-muted">
          {visibleCount} of {draft.length} widgets visible. The reset button restores the
          recommended layout — nothing is saved until you choose Save.
        </p>
      </div>
    </Dialog>
  );
}
