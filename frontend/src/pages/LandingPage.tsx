import { useEffect, useState, type ReactNode } from 'react';
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'framer-motion';
import { useNavigate } from 'react-router-dom';

/* -------------------------------------------------------------------------- */
/*  Styles (3D primitives + keyframes). Colours come from the DAYLINE tokens   */
/*  defined in index.css, so light/dark follows the `.dark` class on <html>.   */
/* -------------------------------------------------------------------------- */
const css = `
.dl-root { --a: rgb(var(--accent)); --a2: rgb(var(--accent-2)); position: relative; overflow-x: hidden; isolation: isolate; }
.dl-bg { position: fixed; inset: 0; z-index: -1; pointer-events: none;
  background:
    radial-gradient(60% 50% at 80% 0%, rgb(var(--accent) / 0.18), transparent 70%),
    radial-gradient(50% 40% at 0% 30%, rgb(var(--accent-2) / 0.14), transparent 70%),
    radial-gradient(40% 40% at 60% 100%, rgb(var(--success) / 0.08), transparent 70%),
    rgb(var(--bg)); }
.dl-grid { position: fixed; inset: 0; z-index: -1; pointer-events: none; opacity: .7;
  background-image: radial-gradient(rgb(var(--muted) / 0.18) 1px, transparent 1px); background-size: 22px 22px;
  -webkit-mask-image: radial-gradient(70% 60% at 50% 30%, #000, transparent 80%); mask-image: radial-gradient(70% 60% at 50% 30%, #000, transparent 80%); }

.dl-grad-text { background: linear-gradient(120deg, rgb(var(--accent)) 0%, rgb(var(--accent-2)) 45%, rgb(var(--success)) 100%);
  -webkit-background-clip: text; background-clip: text; color: transparent; }

/* ---------- hero stage ---------- */
.dl-stage-wrap { --s: 1; position: relative; width: 100%; height: calc(500px * var(--s)); perspective: 1400px; }
.dl-stage { position: absolute; left: 50%; top: 0; width: 460px; height: 500px; margin-left: -230px; transform-origin: top center; scale: var(--s); transform-style: preserve-3d; }
@media (max-width: 1023px) { .dl-stage-wrap { --s: .9; } }
@media (max-width: 639px)  { .dl-stage-wrap { --s: .72; } }
@media (max-width: 400px)  { .dl-stage-wrap { --s: .6; } }
.dl-layer { position: absolute; transform-style: preserve-3d; }
.dl-float { animation: dl-float 6s ease-in-out infinite; transform-style: preserve-3d; }
.dl-float.d2 { animation-duration: 7.5s; animation-delay: -2s; }
.dl-float.d3 { animation-duration: 5s; animation-delay: -1s; }
.dl-float.d4 { animation-duration: 8.5s; animation-delay: -4s; }
@keyframes dl-float { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-14px); } }

.dl-panel { background: var(--glass-bg); border: 1px solid var(--glass-border); border-radius: 22px;
  -webkit-backdrop-filter: blur(18px) saturate(140%); backdrop-filter: blur(18px) saturate(140%);
  box-shadow: var(--shadow-lift); color: rgb(var(--ink)); }
.dl-slab { background: linear-gradient(145deg, rgb(var(--accent) / .22), rgb(var(--accent-2) / .06) 60%, transparent);
  border: 1px solid var(--glass-border); border-radius: 36px; box-shadow: 0 60px 90px -40px rgb(var(--accent) / .55), inset 0 1px 0 rgba(255,255,255,.25); }
.dl-slab::after { content:''; position:absolute; inset:0; border-radius: inherit; opacity:.6;
  background-image: radial-gradient(rgb(var(--ink) / .14) 1px, transparent 1px); background-size: 16px 16px; }

/* ---------- cube ---------- */
.dl-cube { --c: 70px; width: var(--c); height: var(--c); position: relative; transform-style: preserve-3d; animation: dl-spin 16s linear infinite; }
.dl-cube.slow { animation-duration: 28s; }
.dl-face { position: absolute; inset: 0; display: grid; place-items: center; font-weight: 700; letter-spacing: -.01em;
  border-radius: calc(var(--c) * .14); border: 1px solid rgb(255 255 255 / .35); color: #fff; text-align: center;
  background: linear-gradient(145deg, rgb(var(--accent) / .92), rgb(var(--accent-2) / .78)); backface-visibility: visible;
  box-shadow: inset 0 0 calc(var(--c) * .3) rgb(255 255 255 / .22); }
.dl-face:nth-child(2n) { background: linear-gradient(145deg, rgb(var(--accent-2) / .9), rgb(var(--accent) / .7)); }
.dl-face.f1 { transform: translateZ(calc(var(--c) / 2)); }
.dl-face.f2 { transform: rotateY(90deg)  translateZ(calc(var(--c) / 2)); }
.dl-face.f3 { transform: rotateY(180deg) translateZ(calc(var(--c) / 2)); }
.dl-face.f4 { transform: rotateY(-90deg) translateZ(calc(var(--c) / 2)); }
.dl-face.f5 { transform: rotateX(90deg)  translateZ(calc(var(--c) / 2)); }
.dl-face.f6 { transform: rotateX(-90deg) translateZ(calc(var(--c) / 2)); }
@keyframes dl-spin { from { transform: rotateX(-24deg) rotateY(0deg); } to { transform: rotateX(-24deg) rotateY(360deg); } }
.dl-cube-big { --c: 200px; }
@media (max-width: 639px) { .dl-cube-big { --c: 150px; } }

/* ---------- sphere / rings ---------- */
.dl-sphere { border-radius: 999px; background: radial-gradient(circle at 30% 28%, #fff 0%, rgb(var(--accent-2)) 28%, rgb(var(--accent)) 62%, rgb(var(--accent) / .6) 100%);
  box-shadow: 0 24px 40px -12px rgb(var(--accent) / .65), inset -8px -10px 18px rgb(0 0 0 / .18); }
.dl-ring { border-radius: 999px; border: 7px solid rgb(var(--accent) / .85); box-shadow: 0 0 0 1px rgb(255 255 255 / .2) inset, 0 14px 30px -10px rgb(var(--accent) / .6); animation: dl-ring 9s linear infinite; }
@keyframes dl-ring { from { transform: rotateX(68deg) rotateZ(0deg); } to { transform: rotateX(68deg) rotateZ(360deg); } }

/* ---------- timer ring ---------- */
.dl-arc { stroke-dasharray: 264; stroke-dashoffset: 264; animation: dl-arc 6s ease-in-out infinite alternate; }
@keyframes dl-arc { to { stroke-dashoffset: 70; } }
.dl-bar { transform-origin: bottom; animation: dl-bar 3.6s ease-in-out infinite alternate; }
@keyframes dl-bar { from { transform: scaleY(.55); } to { transform: scaleY(1); } }

/* ---------- marquee ---------- */
.dl-marquee { display: flex; width: max-content; animation: dl-marquee 28s linear infinite; }
@keyframes dl-marquee { to { transform: translateX(-50%); } }

/* ---------- misc ---------- */
.dl-btn-primary { background: linear-gradient(135deg, rgb(var(--accent)), rgb(var(--accent-2))); color: #fff; box-shadow: 0 14px 30px -12px rgb(var(--accent) / .7); }
.dl-btn-ghost { background: var(--glass-bg); border: 1px solid var(--line-strong); color: rgb(var(--ink)); -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px); }
.dl-glow-border { position: relative; }
.dl-glow-border::before { content:''; position:absolute; inset:-1px; border-radius: inherit; padding:1px; pointer-events:none;
  background: linear-gradient(140deg, rgb(var(--accent) / .55), transparent 40%, rgb(var(--accent-2) / .4));
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor; mask-composite: exclude; }

@media (prefers-reduced-motion: reduce) {
  .dl-cube, .dl-ring, .dl-float, .dl-marquee, .dl-arc, .dl-bar { animation: none !important; }
  .dl-arc { stroke-dashoffset: 90; }
}
`;

/* -------------------------------------------------------------------------- */
/*  Small building blocks                                                      */
/* -------------------------------------------------------------------------- */

function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <span
        className="grid h-9 w-9 place-items-center rounded-xl text-white"
        style={{ background: 'linear-gradient(135deg, rgb(var(--accent)), rgb(var(--accent-2)))', boxShadow: '0 8px 20px -8px rgb(var(--accent) / .8)' }}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
          <path d="M4 17h16" />
          <path d="M7 12h10" opacity=".75" />
          <path d="M10 7h4" opacity=".5" />
        </svg>
      </span>
      <span className="text-[15px] font-extrabold tracking-[0.18em]" style={{ color: 'rgb(var(--ink))' }}>
        DAYLINE
      </span>
    </div>
  );
}

function GoogleG() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.24 1.4-1.7 4.1-5.5 4.1a6.2 6.2 0 0 1 0-12.4c1.9 0 3.2.8 3.9 1.5l2.7-2.6A9.9 9.9 0 0 0 12 2a10 10 0 1 0 0 20c5.8 0 9.6-4 9.6-9.8 0-.7-.1-1.2-.2-1.8H12z" />
    </svg>
  );
}

/** Pointer-driven 3D tilt wrapper for cards. */
function Tilt({ children, className = '', max = 9 }: { children: ReactNode; className?: string; max?: number }) {
  const reduce = useReducedMotion();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotateX = useSpring(useTransform(y, [-0.5, 0.5], [max, -max]), { stiffness: 180, damping: 18 });
  const rotateY = useSpring(useTransform(x, [-0.5, 0.5], [-max, max]), { stiffness: 180, damping: 18 });

  return (
    <motion.div
      className={className}
      style={reduce ? undefined : { rotateX, rotateY, transformPerspective: 900, transformStyle: 'preserve-3d' }}
      onPointerMove={(e) => {
        if (e.pointerType === 'touch') return;
        const r = e.currentTarget.getBoundingClientRect();
        x.set((e.clientX - r.left) / r.width - 0.5);
        y.set((e.clientY - r.top) / r.height - 0.5);
      }}
      onPointerLeave={() => {
        x.set(0);
        y.set(0);
      }}
    >
      {children}
    </motion.div>
  );
}

function Cube({ size = 70, labels, slow = false, className = '' }: { size?: number; labels?: string[]; slow?: boolean; className?: string }) {
  const faces = labels ?? ['', '', '', '', '', ''];
  return (
    <div className={`dl-cube ${slow ? 'slow' : ''} ${className}`} style={labels ? undefined : ({ ['--c' as string]: `${size}px` } as React.CSSProperties)}>
      {faces.map((l, i) => (
        <div key={i} className={`dl-face f${i + 1}`} style={{ fontSize: labels ? 'calc(var(--c) * .15)' : undefined }}>
          {l}
        </div>
      ))}
    </div>
  );
}

const reveal = {
  initial: { opacity: 0, y: 28 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '-80px' },
  transition: { duration: 0.7, ease: [0.22, 1, 0.36, 1] as const },
};

/* -------------------------------------------------------------------------- */
/*  Hero 3D scene                                                              */
/* -------------------------------------------------------------------------- */

function HeroScene() {
  const reduce = useReducedMotion();
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rotateY = useSpring(useTransform(mx, [-0.5, 0.5], [-34, -6]), { stiffness: 60, damping: 16 });
  const rotateX = useSpring(useTransform(my, [-0.5, 0.5], [22, 2]), { stiffness: 60, damping: 16 });

  const tasks = [
    { t: 'Design review', done: true },
    { t: 'Write sprint notes', done: true },
    { t: 'Deep work: API layer', done: false },
  ];

  return (
    <div
      className="dl-stage-wrap"
      onPointerMove={(e) => {
        if (e.pointerType === 'touch') return;
        const r = e.currentTarget.getBoundingClientRect();
        mx.set((e.clientX - r.left) / r.width - 0.5);
        my.set((e.clientY - r.top) / r.height - 0.5);
      }}
      onPointerLeave={() => {
        mx.set(0);
        my.set(0);
      }}
      aria-hidden="true"
    >
      <motion.div
        className="dl-stage"
        style={reduce ? { rotateX: 12, rotateY: -20 } : { rotateX, rotateY }}
        initial={{ opacity: 0, scale: 0.92 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
      >
        {/* base slab */}
        <div className="dl-layer dl-slab" style={{ left: 40, top: 70, width: 390, height: 390, transform: 'translateZ(-30px)' }} />

        {/* orbit ring */}
        <div className="dl-layer" style={{ left: 60, top: 90, width: 350, height: 350, transform: 'translateZ(20px)' }}>
          <div className="dl-ring" style={{ width: '100%', height: '100%', opacity: 0.55 }} />
        </div>

        {/* tasks card */}
        <div className="dl-layer" style={{ left: 10, top: 40, width: 290, transform: 'translateZ(70px)' }}>
          <div className="dl-float">
            <div className="dl-panel p-4">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-[13px] font-semibold">Today</span>
                <span className="rounded-full px-2 py-0.5 text-[11px] font-medium" style={{ background: 'rgb(var(--accent) / .14)', color: 'rgb(var(--accent))' }}>
                  2 / 3
                </span>
              </div>
              <ul className="space-y-2.5">
                {tasks.map((k) => (
                  <li key={k.t} className="flex items-center gap-2.5 text-[13px]">
                    <span
                      className="grid h-[18px] w-[18px] shrink-0 place-items-center rounded-md"
                      style={{ background: k.done ? 'rgb(var(--success))' : 'transparent', border: k.done ? 'none' : '1.5px solid var(--line-strong)' }}
                    >
                      {k.done && (
                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
                          <path d="m5 12 5 5 9-10" />
                        </svg>
                      )}
                    </span>
                    <span style={{ color: k.done ? 'rgb(var(--muted))' : 'rgb(var(--ink))', textDecoration: k.done ? 'line-through' : 'none' }}>{k.t}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* focus timer */}
        <div className="dl-layer" style={{ left: 250, top: 190, width: 190, transform: 'translateZ(130px)' }}>
          <div className="dl-float d2">
            <div className="dl-panel grid place-items-center p-4">
              <div className="relative h-[120px] w-[120px]">
                <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
                  <circle cx="50" cy="50" r="42" fill="none" stroke="var(--ring-track)" strokeWidth="8" />
                  <circle className="dl-arc" cx="50" cy="50" r="42" fill="none" stroke="rgb(var(--accent))" strokeWidth="8" strokeLinecap="round" />
                </svg>
                <div className="absolute inset-0 grid place-items-center text-center">
                  <div>
                    <div className="tnum text-[22px] font-bold leading-none">18:42</div>
                    <div className="mt-1 text-[10px] uppercase tracking-wider" style={{ color: 'rgb(var(--muted))' }}>Focus</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* insights */}
        <div className="dl-layer" style={{ left: 30, top: 285, width: 230, transform: 'translateZ(100px)' }}>
          <div className="dl-float d3">
            <div className="dl-panel p-4">
              <div className="mb-2 flex items-center justify-between text-[12px]">
                <span className="font-semibold">This week</span>
                <span style={{ color: 'rgb(var(--success))' }}>+18%</span>
              </div>
              <div className="flex h-[64px] items-end gap-2">
                {[40, 62, 48, 80, 66, 92, 58].map((h, i) => (
                  <span
                    key={i}
                    className="dl-bar flex-1 rounded-md"
                    style={{ height: `${h}%`, animationDelay: `${i * 0.25}s`, background: i === 5 ? 'linear-gradient(180deg, rgb(var(--accent)), rgb(var(--accent-2)))' : 'rgb(var(--accent) / .28)' }}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* floating 3D objects */}
        <div className="dl-layer" style={{ left: 345, top: 40, transform: 'translateZ(170px)' }}>
          <div className="dl-float d4">
            <Cube size={64} />
          </div>
        </div>
        <div className="dl-layer" style={{ left: 4, top: 410, transform: 'translateZ(190px)' }}>
          <div className="dl-float d2">
            <div className="dl-sphere" style={{ width: 58, height: 58 }} />
          </div>
        </div>
        <div className="dl-layer" style={{ left: 395, top: 395, transform: 'translateZ(150px)' }}>
          <div className="dl-float">
            <div className="dl-sphere" style={{ width: 30, height: 30, opacity: 0.9 }} />
          </div>
        </div>
      </motion.div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Page                                                                       */
/* -------------------------------------------------------------------------- */

const features = [
  {
    title: 'Tasks that stay quiet',
    body: 'Capture, order and finish what matters today. No noisy boards, just a calm list that respects your attention.',
    icon: <path d="m5 12 5 5 9-10" />,
  },
  {
    title: 'A timer built for depth',
    body: 'Start a focus session in one tap, tied to the task in front of you, and let the ring do the counting.',
    icon: (
      <>
        <circle cx="12" cy="13" r="7.5" />
        <path d="M12 9v4l2.5 2M9.5 3h5" />
      </>
    ),
  },
  {
    title: 'Insights that make sense',
    body: 'See when you focus best and how your week is trending, in clean charts instead of dense dashboards.',
    icon: <path d="M5 20V10M12 20V4M19 20v-7" />,
  },
];

const steps = [
  { n: '01', t: 'Plan', d: 'Line up the few things that count today.' },
  { n: '02', t: 'Focus', d: 'Start the timer and work without noise.' },
  { n: '03', t: 'Review', d: 'Check your insights and spot your rhythm.' },
  { n: '04', t: 'Repeat', d: 'Small, steady days compound into progress.' },
];

export default function LandingPage() {
  const navigate = useNavigate();
  const reduce = useReducedMotion();

  const [dark, setDark] = useState<boolean>(() => {
    if (typeof document === 'undefined') return false;
    try {
      const saved = localStorage.getItem('dayline_theme');
      if (saved) return saved === 'dark';
    } catch {
      /* ignore */
    }
    return document.documentElement.classList.contains('dark');
  });

  // Already signed in? Go home (done in an effect, never during render).
  useEffect(() => {
    if (localStorage.getItem('dayline_token') !== null) navigate('/', { replace: true });
  }, [navigate]);

  // Drive the app-wide `.dark` class so every token in index.css switches.
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    try {
      localStorage.setItem('dayline_theme', dark ? 'dark' : 'light');
    } catch {
      /* ignore */
    }
  }, [dark]);

  const chips = ['Tasks', 'Focus timer', 'Insights', 'Light & dark', 'Distraction free', 'Made for deep work'];

  return (
    <div className="dl-root min-h-screen" style={{ color: 'rgb(var(--ink))' }}>
      <style>{css}</style>
      <div className="dl-bg" />
      <div className="dl-grid" />

      {/* ------------------------------ NAV ------------------------------ */}
      <header className="sticky top-0 z-40 safe-top">
        <div className="glass mx-auto mt-3 flex max-w-6xl items-center justify-between rounded-2xl border px-4 py-2.5 sm:px-5" style={{ boxShadow: 'var(--shadow-soft)', width: 'calc(100% - 24px)' }}>
          <Logo />
          <nav className="hidden items-center gap-7 text-sm font-medium md:flex" style={{ color: 'rgb(var(--muted))' }}>
            <a href="#features" className="transition-colors hover:text-[rgb(var(--ink))]">Features</a>
            <a href="#flow" className="transition-colors hover:text-[rgb(var(--ink))]">How it flows</a>
            <a href="#start" className="transition-colors hover:text-[rgb(var(--ink))]">Get started</a>
          </nav>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setDark((d) => !d)}
              aria-label="Toggle theme"
              className="grid h-10 w-10 place-items-center rounded-xl transition-colors"
              style={{ background: 'rgb(var(--surface-2))', color: 'rgb(var(--ink))', border: '1px solid var(--line)' }}
            >
              {dark ? (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
                </svg>
              ) : (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
                </svg>
              )}
            </button>
            <button onClick={() => navigate('/login')} className="hidden h-10 rounded-xl px-4 text-sm font-medium sm:block" style={{ color: 'rgb(var(--ink))' }}>
              Sign in
            </button>
            <button onClick={() => navigate('/register')} className="dl-btn-primary h-10 rounded-xl px-4 text-sm font-semibold">
              Get started
            </button>
          </div>
        </div>
      </header>

      {/* ------------------------------ HERO ------------------------------ */}
      <section className="mx-auto grid max-w-6xl items-center gap-4 px-5 pb-10 pt-10 sm:pt-14 lg:grid-cols-[1.05fr_1fr] lg:gap-6 lg:pt-16">
        <div className="text-center lg:text-left">
          <motion.span
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-5 inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em]"
            style={{ background: 'var(--glass-bg)', borderColor: 'var(--line-strong)', color: 'rgb(var(--accent))' }}
          >
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: 'rgb(var(--success))', boxShadow: '0 0 0 4px rgb(var(--success) / .2)' }} />
            Your productivity workspace
          </motion.span>

          <motion.h1
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
            className="text-balance text-[44px] font-extrabold leading-[1.02] tracking-tight sm:text-6xl lg:text-7xl"
          >
            Plan Clearly.
            <br />
            <span className="dl-grad-text">Focus Deeply.</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.15 }}
            className="mx-auto mt-6 max-w-xl text-base leading-relaxed sm:text-lg lg:mx-0"
            style={{ color: 'rgb(var(--muted))' }}
          >
            DAYLINE brings your tasks, focus timer and productivity insights into a single quiet workspace.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.25 }}
            className="mx-auto mt-9 flex w-full max-w-md flex-col gap-3 sm:max-w-lg sm:flex-row lg:mx-0"
          >
            <motion.button
              whileHover={reduce ? undefined : { y: -3, scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => navigate('/login')}
              className="dl-btn-primary flex h-[52px] flex-1 items-center justify-center gap-2.5 rounded-2xl px-6 text-[15px] font-semibold"
            >
              <span className="grid h-6 w-6 place-items-center rounded-full bg-white"><GoogleG /></span>
              Continue with Google
            </motion.button>
            <motion.button
              whileHover={reduce ? undefined : { y: -3, scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => navigate('/register')}
              className="dl-btn-ghost h-[52px] flex-1 rounded-2xl px-6 text-[15px] font-semibold"
            >
              Sign up with email
            </motion.button>
          </motion.div>

          <p className="mt-4 text-xs" style={{ color: 'rgb(var(--muted))' }}>
            Free to start. Works beautifully on desktop and mobile.
          </p>
        </div>

        <HeroScene />
      </section>

      {/* ----------------------------- MARQUEE ----------------------------- */}
      <div className="relative my-6 overflow-hidden border-y py-4" style={{ borderColor: 'var(--line)', background: 'var(--glass-bg)' }}>
        <div className="dl-marquee">
          {[...chips, ...chips, ...chips, ...chips].map((c, i) => (
            <span key={i} className="mx-6 flex items-center gap-6 whitespace-nowrap text-sm font-semibold uppercase tracking-[0.16em]" style={{ color: 'rgb(var(--muted))' }}>
              {c}
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: 'rgb(var(--accent))' }} />
            </span>
          ))}
        </div>
      </div>

      {/* ---------------------------- FEATURES ---------------------------- */}
      <section id="features" className="mx-auto max-w-6xl px-5 py-16 sm:py-24">
        <motion.div {...reveal} className="mx-auto mb-12 max-w-2xl text-center">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em]" style={{ color: 'rgb(var(--accent))' }}>Features</p>
          <h2 className="text-balance text-3xl font-extrabold tracking-tight sm:text-5xl">Everything your day needs. Nothing it doesn&apos;t.</h2>
        </motion.div>

        <div className="grid gap-5 md:grid-cols-3" style={{ perspective: 1200 }}>
          {features.map((f, i) => (
            <motion.div key={f.title} {...reveal} transition={{ ...reveal.transition, delay: i * 0.1 }}>
              <Tilt className="h-full">
                <div className="card dl-glow-border group h-full p-7" style={{ borderRadius: 24, boxShadow: 'var(--shadow-soft)' }}>
                  <div style={{ transform: 'translateZ(40px)', transformStyle: 'preserve-3d' }}>
                    <span
                      className="mb-6 grid h-14 w-14 place-items-center rounded-2xl text-white"
                      style={{ background: 'linear-gradient(135deg, rgb(var(--accent)), rgb(var(--accent-2)))', boxShadow: '0 18px 28px -12px rgb(var(--accent) / .7)' }}
                    >
                      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        {f.icon}
                      </svg>
                    </span>
                    <h3 className="mb-2 text-xl font-bold tracking-tight">{f.title}</h3>
                    <p className="text-[15px] leading-relaxed" style={{ color: 'rgb(var(--muted))' }}>{f.body}</p>
                  </div>
                </div>
              </Tilt>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ------------------------------ FLOW ------------------------------ */}
      <section id="flow" className="mx-auto max-w-6xl px-5 py-10 sm:py-20">
        <div className="card dl-glow-border grid items-center gap-10 overflow-hidden p-7 sm:p-12 lg:grid-cols-2" style={{ borderRadius: 32, boxShadow: 'var(--shadow-lift)' }}>
          <motion.div {...reveal}>
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em]" style={{ color: 'rgb(var(--accent))' }}>How it flows</p>
            <h2 className="text-balance mb-8 text-3xl font-extrabold tracking-tight sm:text-4xl">One quiet loop, from plan to progress.</h2>
            <ol className="space-y-5">
              {steps.map((s) => (
                <li key={s.n} className="flex gap-4">
                  <span className="tnum mt-0.5 text-sm font-bold" style={{ color: 'rgb(var(--accent))' }}>{s.n}</span>
                  <div>
                    <h3 className="font-bold">{s.t}</h3>
                    <p className="text-[15px]" style={{ color: 'rgb(var(--muted))' }}>{s.d}</p>
                  </div>
                </li>
              ))}
            </ol>
          </motion.div>

          <div className="relative grid min-h-[320px] place-items-center" style={{ perspective: 1000 }} aria-hidden="true">
            <div className="absolute h-64 w-64 rounded-full blur-3xl" style={{ background: 'rgb(var(--accent) / .28)' }} />
            <div className="dl-float" style={{ transformStyle: 'preserve-3d' }}>
              <Cube slow className="dl-cube-big" labels={['Plan', 'Focus', 'Review', 'Repeat', 'DAY', 'LINE']} />
            </div>
            <div className="absolute bottom-6 h-6 w-40 rounded-full blur-xl" style={{ background: 'rgb(var(--ink) / .18)' }} />
          </div>
        </div>
      </section>

      {/* ------------------------------- CTA ------------------------------ */}
      <section id="start" className="mx-auto max-w-6xl px-5 pb-20 pt-10 sm:pb-28">
        <motion.div
          {...reveal}
          className="relative overflow-hidden rounded-[32px] px-6 py-16 text-center text-white sm:px-12 sm:py-20"
          style={{ background: 'linear-gradient(135deg, rgb(var(--accent)), rgb(var(--accent-2)) 70%, rgb(var(--accent)))', boxShadow: '0 40px 80px -30px rgb(var(--accent) / .7)' }}
        >
          <div aria-hidden="true" className="pointer-events-none absolute -left-10 -top-10 opacity-90" style={{ perspective: 700 }}>
            <div className="dl-float"><div className="dl-sphere" style={{ width: 110, height: 110, background: 'radial-gradient(circle at 30% 28%, #fff, rgb(255 255 255 / .35) 55%, rgb(255 255 255 / .1))', boxShadow: 'none' }} /></div>
          </div>
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-14 -right-10 hidden sm:block" style={{ perspective: 700 }}>
            <div className="dl-ring" style={{ width: 230, height: 230, borderColor: 'rgb(255 255 255 / .55)' }} />
          </div>
          <div aria-hidden="true" className="pointer-events-none absolute right-[12%] top-8 hidden md:block" style={{ perspective: 700 }}>
            <div className="dl-float d3"><Cube size={46} /></div>
          </div>

          <h2 className="text-balance relative mx-auto max-w-2xl text-3xl font-extrabold tracking-tight sm:text-5xl">Make tomorrow the clearest day yet.</h2>
          <p className="relative mx-auto mt-4 max-w-lg text-base text-white/80 sm:text-lg">Join DAYLINE and give your best hours somewhere calm to happen.</p>
          <div className="relative mx-auto mt-9 flex max-w-md flex-col justify-center gap-3 sm:max-w-none sm:flex-row">
            <motion.button
              whileHover={reduce ? undefined : { y: -3, scale: 1.04 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => navigate('/register')}
              className="h-[52px] rounded-2xl bg-white px-8 text-[15px] font-semibold shadow-2xl"
              style={{ color: 'rgb(var(--accent))' }}
            >
              Create free account
            </motion.button>
            <motion.button
              whileHover={reduce ? undefined : { y: -3, scale: 1.04 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => navigate('/login')}
              className="h-[52px] rounded-2xl border border-white/40 px-8 text-[15px] font-semibold text-white"
              style={{ background: 'rgb(255 255 255 / .12)' }}
            >
              Sign in
            </motion.button>
          </div>
        </motion.div>
      </section>

      {/* ----------------------------- FOOTER ----------------------------- */}
      <footer className="safe-bottom border-t" style={{ borderColor: 'var(--line)' }}>
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 py-8 text-sm sm:flex-row" style={{ color: 'rgb(var(--muted))' }}>
          <Logo />
          <p>&copy; {new Date().getFullYear()} DAYLINE. Plan clearly. Focus deeply.</p>
        </div>
      </footer>
    </div>
  );
}