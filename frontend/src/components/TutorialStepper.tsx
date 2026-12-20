import { useState, useEffect } from 'react';

interface TutorialStep {
  id: number;
  title: string;
  subtitle: string;
  description: string;
  iconSvg: string;
}

const STEPS: TutorialStep[] = [
  {
    id: 1,
    title: 'Plan Your Day',
    subtitle: 'In one clear view',
    description:
      'Tasks, schedule and notes sit together so nothing slips through. Set due times, priorities, and projects to stay organized.',
    iconSvg:
      '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="9.5" r="3.4"/><path d="M3.5 16.5h17"/><path d="M7.5 20h9"/><path d="M7.5 20h9" opacity="0.55"/></svg>',
  },
  {
    id: 2,
    title: 'Focus That Survives Real Life',
    subtitle: 'Your timer is saved server-side',
    description:
      'Start a focus session and it keeps counting across reloads. Pause, resume, or cancel — your progress is never lost.',
    iconSvg:
      '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="9.5" r="3.4"/><path d="M3.5 16.5h17"/><path d="M7.5 20h9"/><path d="M7.5 20h9" opacity="0.55"/></svg>',
  },
  {
    id: 3,
    title: 'Insights From Your Real Activity',
    subtitle: 'Analytics built only from what you complete',
    description:
      'Productivity score, focus minutes, tasks completed and streaks — everything is derived from your actual data. Empty periods stay empty.',
    iconSvg:
      '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/><line x1="12" y1="15" x2="12" y2="18"/><line x1="9" y1="9" x2="15" y2="9"/></svg>',
  },
  {
    id: 4,
    title: 'Calendar & Timeline',
    subtitle: 'Month view and day timeline',
    description:
      'Visualize your month at a glance, track events, and see how your focus sessions map to your day. 15-minute snapping for precise planning.',
    iconSvg:
      '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="3" y1="14" x2="21" y2="14"/></svg>',
  },
];

export function TutorialStepper({
  onClose,
  onComplete,
}: {
  onClose: () => void;
  onComplete: () => void;
}) {
  const [stepIndex, setStepIndex] = useState(0);
  const [showEnd, setShowEnd] = useState(false);

  useEffect(() => {
    if (stepIndex >= STEPS.length - 1) {
      setShowEnd(true);
    }
  }, [stepIndex]);

  const prevStep = () => {
    if (stepIndex > 0) setStepIndex(stepIndex - 1);
  }

  const nextStep = () => {
    if (stepIndex < STEPS.length - 1) setStepIndex(stepIndex + 1);
    else onComplete();
  }

  const handleSkip = () => {
    onComplete();
  }

  const current = STEPS[stepIndex];

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50">
      <div
        className="bg-white rounded-2xl w-full max-w-md mx-6 p-8 shadow-2xl border border-line animate-in fade-in-0"
      >
        <div className="flex items-start justify-between gap-4 pb-6">
          {stepIndex > 0 && (
            <button onClick={prevStep} className="text-muted/60 hover:text-ink transition-colors" aria-label="Previous step">
              left
            </button>
          )}

          {showEnd ? (
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          ) : (
            <button
              onClick={handleSkip}
              className="text-muted/60 hover:text-ink transition-colors absolute right-4 top-4"
              aria-label="Skip tutorial"
            >
              ✕
            </button>
          )}
        </div>

        <div className="text-center">
          <div className="mb-6">
            <span dangerouslySetInnerHTML={{ __html: current.iconSvg }} />
          </div>

          <h2 className="text-2xl font-semibold tracking-tight text-ink mb-2">
            {current.title}
          </h2>

          <p className="text-muted/60 mb-6 leading-relaxed">
            {current.description}
          </p>

          <div className="flex gap-3 pt-4">
            {stepIndex > 0 && (
              <button onClick={prevStep} className="flex-1 rounded-border border border-line px-4 py-2 text-sm font-medium text-muted hover:bg-surface2 hover:text-ink transition-colors">
                Prev
              </button>
            )}

            <button
              onClick={nextStep}
              className="flex-1 rounded-border bg-accent text-white px-4 py-2 text-sm font-medium transition-colors hover:brightness-[1.06]"
            >
              {stepIndex < STEPS.length - 1 ? 'Next' : 'Get Started'}
            </button>
          </div>
        </div>

        <div className="mt-8 flex justify-between">
          {stepIndex > 0 && (
            <button
              onClick={handleSkip}
              className="text-sm font-medium text-muted/60 hover:text-ink transition-colors"
              aria-label="Skip tutorial"
            >
              Skip
            </button>
          )}

          {showEnd ? (
            <button
              onClick={onClose}
              className="text-sm font-medium text-accent hover:underline"
              aria-label="Close tutorial"
            >
              Not now
            </button>
          ) : (
            <button
              onClick={nextStep}
              className="ml-2 rounded-border bg-accent text-white px-4 py-2 text-sm font-medium transition-colors hover:brightness-[1.06]"
            >
              Next
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
