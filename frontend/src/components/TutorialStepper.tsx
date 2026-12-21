import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  CalendarDays,
  Check,
  ListTodo,
  Palette,
  Sparkles,
  Timer,
  X,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '../lib/utils';

interface TutorialStep {
  id: string;
  icon: LucideIcon;
  title: string;
  subtitle: string;
  description: string;
  tips: string[];
}

const STEPS: TutorialStep[] = [
  {
    id: 'welcome',
    icon: Sparkles,
    title: 'Welcome to DAYLINE',
    subtitle: 'Your day, in one calm place',
    description:
      'DAYLINE brings your tasks, calendar, focus timer and progress insights into a single quiet workspace. Let us show you around — it takes about a minute.',
    tips: [
      'Everything you see is built from your own real activity.',
      'You can replay this tour anytime from Settings → About.',
    ],
  },
  {
    id: 'tasks',
    icon: ListTodo,
    title: 'Tasks that stay quiet',
    subtitle: 'Plan what matters today',
    description:
      'Capture tasks with due dates, priorities, categories and projects. The Today, Upcoming, Overdue and Completed views keep the list calm and ordered.',
    tips: [
      'Recurring tasks generate their next occurrence automatically when completed.',
      'Subtasks and tags help you break big work into small steps.',
    ],
  },
  {
    id: 'calendar',
    icon: CalendarDays,
    title: 'Calendar & timeline',
    subtitle: 'See your week at a glance',
    description:
      'Add events with reminders, then switch to the day timeline to see how your meetings and focus blocks fit together. Times snap to 15-minute steps.',
    tips: [
      'Events can carry a category colour so your month reads at a glance.',
      'Reminders appear as in-app toasts while DAYLINE is open.',
    ],
  },
  {
    id: 'focus',
    icon: Timer,
    title: 'A focus timer built for depth',
    subtitle: 'It survives reloads and real life',
    description:
      'Start a focus session tied to any task. Sessions are stored with real timestamps on the server, so closing the tab, sleeping your device or switching phones never loses progress.',
    tips: [
      'Pause, resume or cancel — the timer always knows the truth.',
      'Completing your daily focus goal creates a celebration notification.',
    ],
  },
  {
    id: 'analytics',
    icon: BarChart3,
    title: 'Insights from real activity',
    subtitle: 'Only what you actually did',
    description:
      'Analytics blend task completion with focus minutes into a daily productivity score, streaks and category breakdowns. Empty periods stay honestly empty.',
    tips: [
      'Compare any date range up to one year.',
      'The score updates automatically as your focus goal changes.',
    ],
  },
  {
    id: 'personalise',
    icon: Palette,
    title: 'Make it yours',
    subtitle: 'Six themes and fine-grained settings',
    description:
      'Pick from Light, Dark, System, Sunrise, Ocean and Midnight themes. Set week start, clock format, focus durations, reminders, dashboard layout and export your data anytime.',
    tips: [
      'Themes and preferences sync to your account across devices.',
      'Your profile photo lives in Settings → Profile.',
    ],
  },
];

interface TutorialStepperProps {
  /** Called when the user finishes or skips the tour. */
  onComplete: () => void;
}

/**
 * First-run product tour: a themed modal with Prev / Next / Skip controls,
 * step dots, a progress bar and keyboard support (← → Esc).
 */
export function TutorialStepper({ onComplete }: TutorialStepperProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const [direction, setDirection] = useState(1);

  const isLast = stepIndex === STEPS.length - 1;
  const step = STEPS[stepIndex];
  const Icon = step.icon;

  const goNext = useCallback(() => {
    if (isLast) {
      onComplete();
      return;
    }
    setDirection(1);
    setStepIndex((index) => Math.min(index + 1, STEPS.length - 1));
  }, [isLast, onComplete]);

  const goPrev = useCallback(() => {
    setDirection(-1);
    setStepIndex((index) => Math.max(index - 1, 0));
  }, []);

  // Keyboard navigation: arrows move between steps, Escape skips.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        goNext();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        goPrev();
      } else if (event.key === 'Escape') {
        event.preventDefault();
        onComplete();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goNext, goPrev, onComplete]);

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="DAYLINE product tour"
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-[var(--overlay)] backdrop-blur-sm" aria-hidden="true" />

      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        className="relative w-full max-w-lg overflow-hidden rounded-3xl border border-line bg-surface shadow-[var(--shadow-lift)]"
      >
        {/* Progress bar */}
        <div className="h-1 w-full bg-surface2" aria-hidden="true">
          <motion.div
            className="h-full bg-accent"
            initial={false}
            animate={{ width: `${((stepIndex + 1) / STEPS.length) * 100}%` }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          />
        </div>

        <div className="p-6 sm:p-8">
          {/* Header row: step counter + skip */}
          <div className="mb-6 flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
              Step {stepIndex + 1} of {STEPS.length}
            </span>
            <button
              type="button"
              onClick={onComplete}
              className="grid h-8 w-8 place-items-center rounded-xl text-muted transition-colors hover:bg-surface2 hover:text-ink"
              aria-label="Skip tutorial"
              title="Skip tutorial"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* Animated step content */}
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={step.id}
              initial={{ opacity: 0, x: direction * 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: direction * -24 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
              <span className="mb-5 grid h-14 w-14 place-items-center rounded-2xl bg-accent/12 text-accent">
                <Icon className="h-7 w-7" aria-hidden="true" />
              </span>

              <h2 className="text-[22px] font-bold tracking-tight text-ink">
                {step.title}
              </h2>
              <p className="mt-1 text-[13px] font-medium text-accent">
                {step.subtitle}
              </p>

              <p className="mt-3 text-[14px] leading-relaxed text-muted">
                {step.description}
              </p>

              <ul className="mt-4 space-y-2">
                {step.tips.map((tip) => (
                  <li key={tip} className="flex items-start gap-2 text-[12.5px] leading-relaxed text-muted">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" aria-hidden="true" />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </motion.div>
          </AnimatePresence>

          {/* Step dots */}
          <div className="mt-6 flex items-center justify-center gap-1.5" aria-hidden="true">
            {STEPS.map((item, index) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setDirection(index > stepIndex ? 1 : -1);
                  setStepIndex(index);
                }}
                className={cn(
                  'h-1.5 rounded-full transition-all duration-300',
                  index === stepIndex
                    ? 'w-6 bg-accent'
                    : index < stepIndex
                      ? 'w-1.5 bg-accent/40'
                      : 'w-1.5 bg-line-strong',
                )}
                aria-label={`Go to step ${index + 1}: ${item.title}`}
              />
            ))}
          </div>

          {/* Controls */}
          <div className="mt-6 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onComplete}
              className="rounded-xl px-3 py-2 text-[13px] font-medium text-muted transition-colors hover:bg-surface2 hover:text-ink"
            >
              Skip tour
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={goPrev}
                disabled={stepIndex === 0}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-xl border border-line px-4 py-2 text-[13px] font-medium transition-colors',
                  stepIndex === 0
                    ? 'cursor-not-allowed text-muted/40'
                    : 'text-ink hover:border-line-strong hover:bg-surface2',
                )}
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Prev
              </button>

              <button
                type="button"
                onClick={goNext}
                className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-5 py-2 text-[13px] font-semibold text-white shadow-[0_10px_24px_-10px_rgb(var(--accent)/0.7)] transition-all hover:brightness-[1.06] active:scale-[0.97] dark:text-[#0d0b1a]"
              >
                {isLast ? (
                  <>
                    Start using DAYLINE
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  </>
                ) : (
                  <>
                    Next
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

