import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Search, ListChecks, CalendarDays, Timer, BarChart3, Sparkles, Settings, HelpCircle, type LucideIcon } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { cn } from '../../lib/utils';

interface Command {
  id: string;
  label: string;
  description: string;
  icon: LucideIcon;
  keywords: string[];
  action: () => void;
  section: string;
}

function getFilteredCommands(
  commands: Command[],
  query: string,
): Command[] {
  if (!query.trim()) return commands;
  const lowerQuery = query.toLowerCase();
  return commands.filter((cmd) =>
    cmd.label.toLowerCase().includes(lowerQuery) ||
    cmd.description.toLowerCase().includes(lowerQuery) ||
    cmd.keywords.some((k) => k.toLowerCase().includes(lowerQuery)),
  );
}

function CommandItem({
  command,
  isSelected,
  onSelect,
}: {
  command: Command;
  isSelected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        'w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors',
        isSelected
          ? 'bg-accent/10 text-accent'
          : 'text-ink hover:bg-surface2',
      )}
      role="option"
      aria-selected={isSelected}
    >
      <span className={cn('grid h-8 w-8 place-items-center rounded-lg', isSelected ? 'bg-accent/20' : 'bg-surface2 text-muted')}>
        <command.icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-medium">{command.label}</p>
        <p className="truncate text-[11px] text-muted">{command.description}</p>
      </div>
      <kbd className="hidden sm:inline-flex items-center gap-1 rounded bg-surface2 px-1.5 py-0.5 text-[10px] font-mono text-muted">
        <span>⌘</span>
        <span>K</span>
      </kbd>
    </button>
  );
}

function SectionHeader({ title }: { title: string }) {
  return (
    <div className="px-3 py-1.5 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted">
      {title}
    </div>
  );
}

export function CommandPalette() {
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const portalRoot = useRef<HTMLDivElement | null>(null);

  const commands = useMemo<Command[]>(() => [
    {
      id: 'nav-overview',
      label: 'Go to Overview',
      description: 'View your daily dashboard',
      icon: ListChecks,
      keywords: ['home', 'dashboard', 'overview'],
      action: () => navigate('/'),
      section: 'Navigation',
    },
    {
      id: 'nav-tasks',
      label: 'Go to Tasks',
      description: 'Manage your tasks and projects',
      icon: ListChecks,
      keywords: ['tasks', 'todos', 'kanban'],
      action: () => navigate('/tasks'),
      section: 'Navigation',
    },
    {
      id: 'nav-habits',
      label: 'Go to Habits',
      description: 'Track your daily habits',
      icon: Sparkles,
      keywords: ['habits', 'streaks', 'routine'],
      action: () => navigate('/habits'),
      section: 'Navigation',
    },
    {
      id: 'nav-calendar',
      label: 'Go to Calendar',
      description: 'View and manage events',
      icon: CalendarDays,
      keywords: ['calendar', 'events', 'schedule'],
      action: () => navigate('/calendar'),
      section: 'Navigation',
    },
    {
      id: 'nav-focus',
      label: 'Go to Focus',
      description: 'Start a focus session',
      icon: Timer,
      keywords: ['focus', 'pomodoro', 'timer'],
      action: () => navigate('/focus'),
      section: 'Navigation',
    },
    {
      id: 'nav-analytics',
      label: 'Go to Analytics',
      description: 'View productivity insights',
      icon: BarChart3,
      keywords: ['analytics', 'stats', 'charts'],
      action: () => navigate('/analytics'),
      section: 'Navigation',
    },
    {
      id: 'nav-review',
      label: 'Go to Weekly Review',
      description: 'Reflect on your progress',
      icon: Sparkles,
      keywords: ['review', 'weekly', 'reflect'],
      action: () => navigate('/review'),
      section: 'Navigation',
    },
    {
      id: 'nav-settings',
      label: 'Open Settings',
      description: 'Configure your preferences',
      icon: Settings,
      keywords: ['settings', 'preferences', 'config'],
      action: () => navigate('/settings'),
      section: 'Navigation',
    },
    {
      id: 'action-new-task',
      label: 'Create a new task',
      description: 'Add a task to your list',
      icon: ListChecks,
      keywords: ['new', 'create', 'add', 'task'],
      action: () => {
        navigate('/tasks');
        setTimeout(() => {
          const event = new CustomEvent('command:new-task');
          window.dispatchEvent(event);
        }, 100);
      },
      section: 'Actions',
    },
    {
      id: 'action-new-event',
      label: 'Create a new event',
      description: 'Schedule an event on your calendar',
      icon: CalendarDays,
      keywords: ['new', 'create', 'add', 'event', 'schedule'],
      action: () => {
        navigate('/calendar');
        setTimeout(() => {
          const event = new CustomEvent('command:new-event');
          window.dispatchEvent(event);
        }, 100);
      },
      section: 'Actions',
    },
    {
      id: 'action-start-focus',
      label: 'Start a focus session',
      description: 'Begin a pomodoro timer',
      icon: Timer,
      keywords: ['start', 'focus', 'pomodoro', 'timer'],
      action: () => {
        navigate('/focus');
        setTimeout(() => {
          const event = new CustomEvent('command:start-focus');
          window.dispatchEvent(event);
        }, 100);
      },
      section: 'Actions',
    },
    {
      id: 'help-shortcuts',
      label: 'Keyboard shortcuts',
      description: 'View all available shortcuts',
      icon: HelpCircle,
      keywords: ['shortcuts', 'keys', 'hotkeys', 'help'],
      action: () => {
        const event = new CustomEvent('command:show-shortcuts');
        window.dispatchEvent(event);
      },
      section: 'Help',
    },
  ], [navigate]);

  const filteredCommands = useMemo(() => getFilteredCommands(commands, query), [commands, query]);

  useEffect(() => {
    if (isOpen) {
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsOpen((prev) => !prev);
      }
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
        setQuery('');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          setSelectedIndex((prev) => Math.min(prev + 1, filteredCommands.length - 1));
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          setSelectedIndex((prev) => Math.max(prev - 1, 0));
        } else if (e.key === 'Enter' && filteredCommands[selectedIndex]) {
          e.preventDefault();
          filteredCommands[selectedIndex].action();
          setIsOpen(false);
          setQuery('');
        }
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
    }
  }, [isOpen, filteredCommands, selectedIndex]);

  if (!isOpen) return null;

  if (!portalRoot.current && typeof document !== 'undefined') {
    portalRoot.current = document.createElement('div');
    document.body.appendChild(portalRoot.current);
  }

  const content = (
    <div className="fixed inset-0 z-[100] flex items-start justify-center pt-16 px-4">
      <div className="absolute inset-0 bg-overlay" onClick={() => { setIsOpen(false); setQuery(''); }} />
      <div className="relative w-full max-w-2xl rounded-2xl border border-line bg-surface shadow-lift overflow-hidden">
        <div className="relative flex items-center gap-2 border-b border-line px-4 py-3">
          <Search className="h-5 w-5 text-muted absolute left-4" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setSelectedIndex(0); }}
            onKeyDown={(e) => { if (e.key === 'Escape') { setIsOpen(false); setQuery(''); }} }
            placeholder="Type a command or search…"
            className="w-full h-10 pl-10 pr-4 bg-surface2/50 rounded-lg text-ink placeholder:text-muted/60 focus:outline-none focus:ring-2 focus:ring-accent"
            autoComplete="off"
            spellCheck={false}
            aria-label="Command palette search"
          />
          <kbd className="hidden sm:inline-flex items-center gap-1 rounded bg-surface2 px-2 py-0.5 text-[10px] font-mono text-muted ml-2">
            <span>⌘</span>
            <span>K</span>
          </kbd>
          <button
            type="button"
            onClick={() => { setIsOpen(false); setQuery(''); }}
            className="p-1 rounded-lg text-muted hover:text-ink hover:bg-surface2 ml-2"
            aria-label="Close command palette"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2">
          {filteredCommands.length === 0 ? (
            <div className="px-4 py-8 text-center text-muted">
              No commands match your search.
            </div>
          ) : (
            <>
              {Object.entries(
                filteredCommands.reduce((acc, cmd) => {
                  if (!acc[cmd.section]) acc[cmd.section] = [];
                  acc[cmd.section].push(cmd);
                  return acc;
                }, {} as Record<string, Command[]>)
              ).map(([section, cmds]) => (
                <div key={section}>
                  <SectionHeader title={section} />
                  {cmds.map((cmd) => (
                    <CommandItem
                      key={cmd.id}
                      command={cmd}
                      isSelected={filteredCommands[selectedIndex]?.id === cmd.id}
                      onSelect={() => {
                        cmd.action();
                        setIsOpen(false);
                        setQuery('');
                      }}
                    />
                  ))}
                </div>
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  );

  if (!portalRoot.current) return null;
  return createPortal(content, portalRoot.current);
}