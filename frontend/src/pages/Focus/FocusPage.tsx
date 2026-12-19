import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  Play, Pause, RotateCcw, Target, Sun, Moon, Zap,
  Settings, X, CheckCircle2, Clock, TrendingUp, BarChart2,
  Volume2, VolumeX
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { cn } from '../../utils/cn';
import { format, formatDuration, formatDurationLong } from '../../utils/date';
import { btn, btnPrimary, btnSecondary, btnGhost, btnIcon, btnSm, btnLg, card, badge, badgePrimary, badgeSuccess, badgeWarning, section, pageTitle, pageSubtitle, animateIn, label as labelClass, input as inputClass } from '../../components/ui/styles';
import { FocusSessionType, FocusState, FocusSession } from '@dayline/shared';

const SESSION_TYPES: { type: FocusSessionType; label: string; icon: React.ComponentType<{ className?: string }>; defaultDuration: number }[] = [
  { type: 'focus', label: 'Focus', icon: Target, defaultDuration: 25 },
  { type: 'short_break', label: 'Short Break', icon: Sun, defaultDuration: 5 },
  { type: 'long_break', label: 'Long Break', icon: Moon, defaultDuration: 15 },
];

const ambientSounds = [
  { id: 'none', label: 'None', icon: VolumeX },
  { id: 'rain', label: 'Rain', icon: '🌧️' },
  { id: 'forest', label: 'Forest', icon: '🌲' },
  { id: 'ocean', label: 'Ocean', icon: '🌊' },
  { id: 'white-noise', label: 'White Noise', icon: '📻' },
  { id: 'lofi', label: 'Lo-fi Beats', icon: '🎵' },
];

// Demo data
const demoSessions: FocusSession[] = [
  { id: '1', userId: '1', type: 'focus', status: 'completed', plannedDuration: 25, actualDuration: 25, startedAt: new Date(Date.now() - 2 * 3600000), endedAt: new Date(Date.now() - 1.5 * 3600000), totalPausedDuration: 0, isManualEntry: false, createdAt: new Date(), updatedAt: new Date() },
  { id: '2', userId: '1', type: 'short_break', status: 'completed', plannedDuration: 5, actualDuration: 5, startedAt: new Date(Date.now() - 1.5 * 3600000), endedAt: new Date(Date.now() - 1.4 * 3600000), totalPausedDuration: 0, isManualEntry: false, createdAt: new Date(), updatedAt: new Date() },
  { id: '3', userId: '1', type: 'focus', status: 'completed', plannedDuration: 25, actualDuration: 25, startedAt: new Date(Date.now() - 1.3 * 3600000), endedAt: new Date(Date.now() - 0.9 * 3600000), totalPausedDuration: 0, isManualEntry: false, createdAt: new Date(), updatedAt: new Date() },
  { id: '4', userId: '1', type: 'focus', status: 'completed', plannedDuration: 25, actualDuration: 23, startedAt: new Date(Date.now() - 1800000), endedAt: new Date(Date.now() - 1400000), totalPausedDuration: 120000, isManualEntry: false, createdAt: new Date(), updatedAt: new Date() },
];

const demoStats = {
  todayFocusMinutes: 73,
  todaySessions: 3,
  weeklyFocusMinutes: 420,
  weeklySessions: 18,
  monthlyFocusMinutes: 1680,
  currentStreak: 7,
  longestStreak: 14,
  dailyGoalMinutes: 120,
  completionPercentage: 61,
  sessionsByType: { focus: 3, short_break: 1, long_break: 0 },
  averageSessionLength: 24.5,
  history: [
    { date: '2024-12-12', focusMinutes: 100, sessions: 4 },
    { date: '2024-12-13', focusMinutes: 125, sessions: 5 },
    { date: '2024-12-14', focusMinutes: 75, sessions: 3 },
    { date: '2024-12-15', focusMinutes: 150, sessions: 6 },
    { date: '2024-12-16', focusMinutes: 50, sessions: 2 },
    { date: '2024-12-17', focusMinutes: 110, sessions: 4 },
    { date: '2024-12-18', focusMinutes: 73, sessions: 3 },
  ],
};

export function FocusPage() {
  const [activeType, setActiveType] = useState<FocusSessionType>('focus');
  const [state, setState] = useState<FocusState>({
    type: 'focus',
    status: 'completed',
    remainingMs: 25 * 60 * 1000,
    elapsedMs: 0,
    completedSessions: 3,
  });
  const [settings, setSettings] = useState({
    focusDuration: 25,
    shortBreak: 5,
    longBreak: 15,
    longBreakInterval: 4,
    autoStartBreaks: false,
    autoStartFocus: false,
    dailyGoalMinutes: 120,
    soundEnabled: true,
    soundVolume: 0.5,
    ambientSound: 'none',
  });
  const [showSettings, setShowSettings] = useState(false);
  const [showFullscreen, setShowFullscreen] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  const intervalRef = useRef<number | null>(null);
  const plannedEndTimeRef = useRef<number | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);

  // Initialize from localStorage
  useEffect(() => {
    const saved = localStorage.getItem('dayline-focus-state');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.plannedEndTime) {
          const now = Date.now();
          const remaining = Math.max(0, parsed.plannedEndTime - now);
          if (remaining > 0 && parsed.status === 'running') {
            setState({
              ...parsed,
              remainingMs: remaining,
              elapsedMs: parsed.plannedDuration * 60 * 1000 - remaining,
            });
            plannedEndTimeRef.current = parsed.plannedEndTime;
            startTimer();
          } else if (parsed.status === 'running') {
            // Session completed while away
            completeSession();
          } else {
            setState(parsed);
          }
        }
      } catch (e) {
        console.error('Failed to parse focus state:', e);
      }
    }

    const savedSettings = localStorage.getItem('dayline-focus-settings');
    if (savedSettings) {
      try {
        setSettings(JSON.parse(savedSettings));
      } catch (e) {}
    }
  }, []);

  // Persist state
  useEffect(() => {
    const toSave = {
      ...state,
      plannedEndTime: plannedEndTimeRef.current,
    };
    localStorage.setItem('dayline-focus-state', JSON.stringify(toSave));
  }, [state]);

  useEffect(() => {
    localStorage.setItem('dayline-focus-settings', JSON.stringify(settings));
  }, [settings]);

  // Timer logic
  const startTimer = useCallback(() => {
    if (intervalRef.current) return;
    
    intervalRef.current = window.setInterval(() => {
      setState((prev: FocusState) => {
        if (prev.status !== 'running') return prev;
        
        const now = Date.now();
        const endTime = plannedEndTimeRef.current;
        if (!endTime) return prev;
        
        const remaining = Math.max(0, endTime - now);
        const elapsed = (prev.plannedDuration || 25) * 60 * 1000 - remaining;
        
        if (remaining <= 0) {
          completeSession();
          return { ...prev, status: 'completed', remainingMs: 0, elapsedMs: (prev.plannedDuration || 25) * 60 * 1000 };
        }
        
        return { ...prev, remainingMs: remaining, elapsedMs: elapsed };
      });
    }, 250); // Update 4x per second for smooth display
  }, []);

  const pauseTimer = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    setState((prev: FocusState) => ({ ...prev, status: 'paused' }));
  }, []);

  const resumeTimer = useCallback(() => {
    if (state.status !== 'paused') return;
    
    const now = Date.now();
    const remaining = state.remainingMs;
    plannedEndTimeRef.current = now + remaining;
    
    setState((prev: FocusState) => ({ ...prev, status: 'running' }));
    startTimer();
  }, [state.remainingMs, state.status, startTimer]);

  const resetTimer = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    plannedEndTimeRef.current = null;
    const duration = getCurrentDuration();
    setState((prev: FocusState) => ({
      ...prev,
      status: 'completed',
      remainingMs: duration * 60 * 1000,
      elapsedMs: 0,
    }));
  }, []);

  const completeSession = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    plannedEndTimeRef.current = null;
    
    const completedDuration = getCurrentDuration();
    
    // Play completion sound
    if (settings.soundEnabled) {
      playCompletionSound();
    }
    
    // Show notification
    const sessionConfig = SESSION_TYPES.find(s => s.type === state.type);
    toast.success(`${sessionConfig?.label} completed!`, { icon: '✅' });
    
    // Update state
    setState((prev: FocusState) => ({
      ...prev,
      status: 'completed',
      remainingMs: 0,
      elapsedMs: completedDuration * 60 * 1000,
      completedSessions: prev.type === 'focus' ? prev.completedSessions + 1 : prev.completedSessions,
    }));
    
    // Auto-start next session
    if (state.type === 'focus') {
      const nextIsLongBreak = (state.completedSessions + 1) % settings.longBreakInterval === 0;
      const nextType = nextIsLongBreak ? 'long_break' : 'short_break';
      
      if (settings.autoStartBreaks) {
        setTimeout(() => {
          setActiveType(nextType);
          startSession(nextType);
        }, 1000);
      }
    } else if (settings.autoStartFocus) {
      setTimeout(() => {
        setActiveType('focus');
        startSession('focus');
      }, 1000);
    }
  }, [state.type, state.completedSessions, settings]);

  const startSession = useCallback((type: FocusSessionType) => {
    const duration = getDurationForType(type);
    const now = Date.now();
    const endTime = now + duration * 60 * 1000;
    
    plannedEndTimeRef.current = endTime;
    
    setState((prev: FocusState) => ({
      ...prev,
      type,
      status: 'running',
      plannedDuration: duration,
      remainingMs: duration * 60 * 1000,
      elapsedMs: 0,
    }));
    
    setActiveType(type);
    startTimer();
    
    if (settings.soundEnabled) {
      playStartSound();
    }
  }, [settings, startTimer]);

  const getCurrentDuration = () => {
    const config = SESSION_TYPES.find(s => s.type === activeType);
    return settings[`${config?.type === 'focus' ? 'focusDuration' : config?.type === 'short_break' ? 'shortBreak' : 'longBreak'}`] || config?.defaultDuration || 25;
  };

  const getDurationForType = (type: FocusSessionType) => {
    if (type === 'focus') return settings.focusDuration;
    if (type === 'short_break') return settings.shortBreak;
    return settings.longBreak;
  };

  const formatMs = (ms: number) => {
    const mins = Math.floor(ms / 60000);
    const secs = Math.floor((ms % 60000) / 1000);
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const plannedDuration = state.plannedDuration || getCurrentDuration();
  const progress = plannedDuration > 0 
    ? 1 - (state.remainingMs / (plannedDuration * 60 * 1000))
    : 0;

  // Audio functions
  const playTone = (frequency: number, duration: number, type: 'sine' | 'square' | 'triangle' = 'sine') => {
    if (!settings.soundEnabled) return;
    
    try {
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      }
      const ctx = audioContextRef.current;
      
      if (ctx.state === 'suspended') {
        ctx.resume();
      }
      
      const oscillator = ctx.createOscillator();
      const gainNode = ctx.createGain();
      
      oscillator.type = type;
      oscillator.frequency.value = frequency;
      gainNode.gain.value = settings.soundVolume * 0.1;
      
      oscillator.connect(gainNode);
      gainNode.connect(ctx.destination);
      
      oscillator.start(ctx.currentTime);
      oscillator.stop(ctx.currentTime + duration);
    } catch (e) {
      console.warn('Audio playback failed:', e);
    }
  };

  const playStartSound = () => {
    playTone(523.25, 0.15); // C5
    setTimeout(() => playTone(659.25, 0.15), 100); // E5
    setTimeout(() => playTone(783.99, 0.2), 200); // G5
  };

  const playCompletionSound = () => {
    playTone(783.99, 0.2); // G5
    setTimeout(() => playTone(1046.50, 0.3), 150); // C6
    setTimeout(() => playTone(1318.51, 0.4), 300); // E6
  };

  const _playPauseSound = () => {
    playTone(440, 0.1); // A4
  };

  const currentConfig = SESSION_TYPES.find(s => s.type === activeType);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className={pageTitle}>Focus Room</h1>
          <p className={pageSubtitle}>Distraction-free productivity sessions</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setShowStats(!showStats)} className={cn(btn, btnGhost, btnSm)}>
            <BarChart2 className="w-4 h-4" />
            Stats
          </button>
          <button onClick={() => setShowHistory(!showHistory)} className={cn(btn, btnGhost, btnSm)}>
            <Clock className="w-4 h-4" />
            History
          </button>
          <button onClick={() => setShowSettings(!showSettings)} className={cn(btn, btnGhost, btnSm)}>
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Timer */}
      <div className="relative">
        <motion.div
          key={activeType}
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 1.05 }}
          transition={{ duration: 200 }}
          className={cn(card, 'p-8 text-center', showFullscreen && 'fixed inset-0 z-[var(--z-modal)] rounded-none p-12')}
        >
          {/* Session Type Selector */}
          <div className="flex items-center justify-center gap-2 mb-6">
            {SESSION_TYPES.map(type => (
              <button
                key={type.type}
                onClick={() => {
                  if (state.status === 'running' || state.status === 'paused') return;
                  setActiveType(type.type);
                  resetTimer();
                }}
                className={cn(
                  'flex items-center gap-2 px-4 py-2 rounded-lg text-body-sm font-medium transition-all',
                  activeType === type.type
                    ? 'bg-accent-primary/10 text-accent-primary border border-accent-primary/20'
                    : 'text-text-secondary hover:text-text-primary hover:bg-surface-secondary'
                )}
                disabled={state.status === 'running' || state.status === 'paused'}
              >
                <type.icon className="w-4 h-4" />
                {type.label}
              </button>
            ))}
          </div>

          {/* Timer Circle */}
          <div className="relative mx-auto mb-8" style={{ width: 280, height: 280 }}>
            <svg viewBox="0 0 280 280" className="w-full h-full transform -rotate-90">
              <circle
                cx="140"
                cy="140"
                r="120"
                fill="none"
                stroke="var(--color-border)"
                strokeWidth="12"
              />
              <motion.circle
                cx="140"
                cy="140"
                r="120"
                fill="none"
                stroke="var(--color-accent-primary)"
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={753.98}
                strokeDashoffset={753.98 * (1 - Math.max(0, Math.min(1, progress)))}
                style={{ filter: 'drop-shadow(0 4px 16px rgba(139, 120, 246, 0.4))' }}
                transition={{ duration: 250, ease: 'easeOut' }}
              />
            </svg>
            
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <motion.span
                key={formatMs(state.remainingMs)}
                className="text-display-xl font-mono font-bold text-text-primary tabular-nums"
                animate={{ scale: state.status === 'running' ? [1, 1.02, 1] : 1 }}
                transition={{ duration: 1000, repeat: state.status === 'running' ? Infinity : 0 }}
              >
                {formatMs(state.remainingMs || getCurrentDuration() * 60 * 1000)}
              </motion.span>
              <p className={cn('text-body text-text-secondary mt-2 capitalize', state.status === 'running' && 'animate-pulse-soft')}>
                {state.status === 'running' ? 'Focus time' : state.status === 'paused' ? 'Paused' : 'Ready to start'}
              </p>
              <p className="text-caption text-text-secondary mt-1">
                {currentConfig?.label} • {getCurrentDuration()} min
              </p>
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center justify-center gap-4 flex-wrap">
            {state.status === 'running' ? (
              <>
                <button onClick={pauseTimer} className={cn(btn, btnSecondary, btnLg)} aria-label="Pause">
                  <Pause className="w-5 h-5" />
                  <span>Pause</span>
                </button>
                <button onClick={resetTimer} className={cn(btn, btnGhost, btnIcon, 'p-3')} aria-label="Reset">
                  <RotateCcw className="w-6 h-6" />
                </button>
              </>
            ) : state.status === 'paused' ? (
              <>
                <button onClick={resumeTimer} className={cn(btn, btnPrimary, btnLg)} aria-label="Resume">
                  <Play className="w-5 h-5" />
                  <span>Resume</span>
                </button>
                <button onClick={resetTimer} className={cn(btn, btnGhost, btnIcon, 'p-3')} aria-label="Reset">
                  <RotateCcw className="w-6 h-6" />
                </button>
              </>
            ) : (
              <>
                <button onClick={() => startSession(activeType)} className={cn(btn, btnPrimary, btnLg, 'px-8')} aria-label="Start session">
                  <Play className="w-5 h-5" />
                  <span>Start {currentConfig?.label.toLowerCase()}</span>
                </button>
                <button onClick={() => setShowFullscreen(true)} className={cn(btn, btnGhost, btnIcon, 'p-3')} aria-label="Fullscreen">
                  <Target className="w-6 h-6" />
                </button>
              </>
            )}
          </div>

          {/* Session Counter */}
          <div className="mt-8 flex items-center justify-center gap-6 text-text-secondary">
            <div className="text-center">
              <p className="text-heading-lg font-bold text-text-primary">{state.completedSessions}</p>
              <p className="text-capton">Sessions today</p>
            </div>
            <div className="w-px h-8 bg-border" />
            <div className="text-center">
              <p className="text-heading-lg font-bold text-text-primary">{formatDuration(demoStats.todayFocusMinutes)}</p>
              <p className="text-capton">Focus time</p>
            </div>
            <div className="w-px h-8 bg-border" />
            <div className="text-center">
              <p className="text-heading-lg font-bold text-text-primary">{demoStats.currentStreak}</p>
              <p className="text-capton">Day streak</p>
            </div>
          </div>
        </motion.div>

        {/* Fullscreen Overlay */}
        {showFullscreen && (
          <div className="fixed inset-0 z-[var(--z-modal-backdrop)] bg-black/80 backdrop-blur-sm animate-fade-in" onClick={() => setShowFullscreen(false)} />
        )}
      </div>

      {/* Ambient Sound */}
      <div className={cn(card, 'p-4', animateIn)}>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-heading-sm font-semibold text-text-primary flex items-center gap-2">
            <Volume2 className="w-5 h-5 text-accent-primary" />
            Ambient Sound
          </h3>
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={settings.soundEnabled}
              onChange={e => setSettings(s => ({ ...s, soundEnabled: e.target.checked }))}
              className="sr-only peer"
            />
            <div className={cn(
              'w-11 h-6 rounded-full transition-colors',
              settings.soundEnabled ? 'bg-accent-primary' : 'bg-surface-secondary'
            )}>
              <span className={cn(
                'absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform',
                settings.soundEnabled ? 'translate-x-5' : 'translate-x-0'
              )} />
            </div>
          </label>
        </div>
        
        {settings.soundEnabled && (
          <div className="flex flex-wrap gap-2">
            {ambientSounds.map(sound => (
              <button
                key={sound.id}
                onClick={() => setSettings(s => ({ ...s, ambientSound: sound.id }))}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-body-sm font-medium transition-all',
                  settings.ambientSound === sound.id
                    ? 'bg-accent-primary/10 text-accent-primary border border-accent-primary/20'
                    : 'text-text-secondary hover:text-text-primary hover:bg-surface-secondary'
                )}
              >
                {typeof sound.icon === 'string' ? sound.icon : <sound.icon className="w-4 h-4" />}
                <span className="ml-1">{sound.label}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Settings Panel */}
      <AnimatePresence>
        {showSettings && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className={cn(card, 'p-6', animateIn)}
          >
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-heading-md font-semibold text-text-primary">Focus Settings</h2>
              <button onClick={() => setShowSettings(false)} className={cn(btn, btnGhost, btnIcon)}>
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className={labelClass}>Focus Duration (min)</label>
                <input
                  type="number"
                  min="1"
                  max="120"
                  value={settings.focusDuration}
                  onChange={e => setSettings(s => ({ ...s, focusDuration: Math.max(1, Math.min(120, parseInt(e.target.value) || 25)) }))}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Short Break (min)</label>
                <input
                  type="number"
                  min="1"
                  max="60"
                  value={settings.shortBreak}
                  onChange={e => setSettings(s => ({ ...s, shortBreak: Math.max(1, Math.min(60, parseInt(e.target.value) || 5)) }))}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Long Break (min)</label>
                <input
                  type="number"
                  min="1"
                  max="120"
                  value={settings.longBreak}
                  onChange={e => setSettings(s => ({ ...s, longBreak: Math.max(1, Math.min(120, parseInt(e.target.value) || 15)) }))}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Long Break Interval</label>
                <input
                  type="number"
                  min="2"
                  max="10"
                  value={settings.longBreakInterval}
                  onChange={e => setSettings(s => ({ ...s, longBreakInterval: Math.max(2, Math.min(10, parseInt(e.target.value) || 4)) }))}
                  className={inputClass}
                />
                <p className="text-caption text-text-secondary mt-1">Focus sessions</p>
              </div>
              <div>
                <label className={labelClass}>Daily Goal (min)</label>
                <input
                  type="number"
                  min="15"
                  max="480"
                  value={settings.dailyGoalMinutes}
                  onChange={e => setSettings(s => ({ ...s, dailyGoalMinutes: Math.max(15, Math.min(480, parseInt(e.target.value) || 120)) }))}
                  className={inputClass}
                />
              </div>
            </div>

            <div className="pt-4 border-t border-border space-y-4">
              <label className="flex items-center justify-between cursor-pointer">
                <div>
                  <p className="text-body font-medium text-text-primary">Auto-start breaks</p>
                  <p className="text-caption text-text-secondary">Automatically start break after focus session</p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.autoStartBreaks}
                  onChange={e => setSettings(s => ({ ...s, autoStartBreaks: e.target.checked }))}
                  className="w-5 h-5 rounded border-border text-accent-primary focus:ring-accent-primary"
                />
              </label>
              <label className="flex items-center justify-between cursor-pointer">
                <div>
                  <p className="text-body font-medium text-text-primary">Auto-start focus</p>
                  <p className="text-caption text-text-secondary">Automatically start next focus session after break</p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.autoStartFocus}
                  onChange={e => setSettings(s => ({ ...s, autoStartFocus: e.target.checked }))}
                  className="w-5 h-5 rounded border-border text-accent-primary focus:ring-accent-primary"
                />
              </label>
              <div>
                <label className={labelClass}>Sound Volume</label>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.1"
                  value={settings.soundVolume}
                  onChange={e => setSettings(s => ({ ...s, soundVolume: parseFloat(e.target.value) }))}
                  className="w-full"
                />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Stats Panel */}
      <AnimatePresence>
        {showStats && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            <StatCard statLabel="Today's Focus" value={formatDuration(demoStats.todayFocusMinutes)} icon={Target} color="accent-primary" progress={demoStats.todayFocusMinutes / demoStats.dailyGoalMinutes} target={`${demoStats.dailyGoalMinutes}min`} />
            <StatCard statLabel="Sessions Today" value={demoStats.todaySessions.toString()} icon={CheckCircle2} color="success" />
            <StatCard statLabel="Weekly Focus" value={formatDuration(demoStats.weeklyFocusMinutes)} icon={Clock} color="warning" />
            <StatCard statLabel="Current Streak" value={`${demoStats.currentStreak} days`} icon={TrendingUp} color="danger" />
            
            <div className="lg:col-span-4" style={{ gridColumn: 'span 4' }}>
              <div className={cn(card, 'p-6')}>
                <h3 className="text-heading-sm font-semibold text-text-primary mb-4">Weekly Progress</h3>
                <div className="flex items-end justify-around h-32 gap-2">
                  {demoStats.history.map((day, index) => (
                    <div key={day.date} className="flex-1 flex flex-col items-center gap-2">
                      <div className="w-full bg-surface-secondary rounded-t overflow-hidden" style={{ height: '100%' }}>
                        <motion.div
                          initial={{ height: 0 }}
                          animate={{ height: `${(day.focusMinutes / 150) * 100}%` }}
                          transition={{ delay: index * 50, duration: 300 }}
                          className="h-full bg-accent-primary rounded-t transition-all"
                        />
                      </div>
                      <span className="text-caption text-text-secondary">{format(day.date, 'EEE')}</span>
                      <span className="text-caption font-medium text-text-primary">{formatDuration(day.focusMinutes)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* History Panel */}
      <AnimatePresence>
        {showHistory && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className={cn(card, 'p-4 overflow-hidden')}
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-heading-md font-semibold text-text-primary">Session History</h2>
              <button onClick={() => setShowHistory(false)} className={cn(btn, btnGhost, btnIcon)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="divide-y divide-border">
              {demoSessions.map(session => (
                <div key={session.id} className="p-3 hover:bg-surface-secondary/50 transition-colors">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center', 
                        session.type === 'focus' ? 'bg-accent-primary/10 text-accent-primary' :
                        session.type === 'short_break' ? 'bg-warning/10 text-warning' :
                        'bg-success/10 text-success'
                      )}>
                        {session.type === 'focus' && <Target className="w-4 h-4" />}
                        {session.type === 'short_break' && <Sun className="w-4 h-4" />}
                        {session.type === 'long_break' && <Moon className="w-4 h-4" />}
                      </div>
                      <div>
                        <p className="text-body font-medium text-text-primary capitalize">{session.type.replace('_', ' ')}</p>
                        <p className="text-caption text-text-secondary">
                          {formatDurationLong(session.actualDuration || session.plannedDuration)} • {format(session.startedAt, 'MMM d, h:mm a')}
                        </p>
                      </div>
                    </div>
                    <span className={cn(badge, session.status === 'completed' ? badgeSuccess : badgeWarning)}>
                      {session.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function StatCard({ statLabel, value, icon: Icon, color, progress, target }: { 
  statLabel: string; 
  value: string; 
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  progress?: number;
  target?: string;
}) {
  return (
    <div className={cn(card, 'p-5')}>
      <div className="flex items-center justify-between mb-3">
        <Icon className={cn('w-5 h-5', `text-${color}`)} />
        {progress !== undefined && (
          <span className="text-caption text-text-secondary">{Math.round(progress * 100)}%</span>
        )}
      </div>
      <p className="text-display-sm font-bold text-text-primary mb-1">{value}</p>
      <p className="text-caption text-text-secondary">{statLabel}</p>
      {progress !== undefined && (
        <div className="h-1.5 bg-surface-secondary rounded-full overflow-hidden mt-3">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${Math.min(progress, 1) * 100}%` }}
            className="h-full bg-accent-primary rounded-full"
            transition={{ duration: 500 }}
          />
        </div>
      )}
      {target && (
        <p className="text-caption text-text-secondary mt-2">Goal: {target}</p>
      )}
    </div>
  );
}