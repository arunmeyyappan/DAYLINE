import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { CalendarCheck, ChartNoAxesColumn, Timer } from 'lucide-react';
import { Logo } from './Logo';
import { ThemeToggle } from './ThemeToggle';

const HIGHLIGHTS = [
  {
    icon: CalendarCheck,
    title: 'Plan the day in one clear view',
    body: 'Tasks, schedule and notes sit together so nothing slips through.',
  },
  {
    icon: Timer,
    title: 'Focus that survives real life',
    body: 'Your timer is saved server-side and keeps counting across reloads.',
  },
  {
    icon: ChartNoAxesColumn,
    title: 'Insights from your real activity',
    body: 'Analytics are built only from what you actually complete and focus on.',
  },
];

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}

export function AuthLayout({ title, subtitle, children, footer }: AuthLayoutProps) {
  return (
    <div className="grid min-h-dvh bg-bg lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      {/* Brand panel — desktop only */}
      <aside className="relative hidden overflow-hidden bg-[#0d0f17] p-10 text-white lg:flex lg:flex-col lg:justify-between xl:p-14">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(900px 520px at 8% 8%, rgba(161,138,255,0.34), transparent 62%), radial-gradient(760px 520px at 92% 88%, rgba(119,112,232,0.26), transparent 60%)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.16]"
          style={{
            backgroundImage:
              'linear-gradient(rgba(255,255,255,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.5) 1px, transparent 1px)',
            backgroundSize: '64px 64px',
            maskImage: 'radial-gradient(ellipse at center, black 20%, transparent 75%)',
            WebkitMaskImage:
              'radial-gradient(ellipse at center, black 20%, transparent 75%)',
          }}
        />

        <div className="relative">
          <Link
            to="/login"
            className="inline-flex items-center gap-2.5 rounded-xl"
            aria-label="DAYLINE"
          >
            <span className="grid h-9 w-9 place-items-center rounded-[12px] bg-white text-[#0d0f17]">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true">
                <circle cx="12" cy="9.5" r="3.4" fill="currentColor" />
                <path d="M3.5 16.5h17" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
                <path d="M7.5 20h9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.55" />
              </svg>
            </span>
            <span className="text-[15px] font-semibold tracking-[0.2em]">DAYLINE</span>
          </Link>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="mt-16 max-w-lg xl:mt-20"
          >
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#b9adff]">
              Your day, in one line
            </p>
            <h2 className="mt-3 text-balance text-[38px] font-semibold leading-[1.08] tracking-[-0.04em] xl:text-[46px]">
              Plan clearly. Focus deeply. Finish calmly.
            </h2>
            <p className="mt-4 max-w-md text-[15px] leading-relaxed text-white/65">
              DAYLINE brings your tasks, calendar, focus timer and productivity
              insights into a single quiet workspace.
            </p>
          </motion.div>
        </div>

        <ul className="relative mt-12 space-y-5">
          {HIGHLIGHTS.map(({ icon: Icon, title, body }, index) => (
            <motion.li
              key={title}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 + index * 0.08, duration: 0.4 }}
              className="flex max-w-lg items-start gap-3.5"
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/10 text-[#c9c0ff] ring-1 ring-white/10">
                <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
              </span>
              <div>
                <p className="text-[14px] font-medium">{title}</p>
                <p className="mt-0.5 text-[13px] leading-relaxed text-white/55">{body}</p>
              </div>
            </motion.li>
          ))}
        </ul>

        <p className="relative text-[11.5px] text-white/40">
          © {new Date().getFullYear()} DAYLINE · A local-first productivity workspace
        </p>
      </aside>

      {/* Form panel */}
      <main className="relative flex flex-col px-5 pb-10 pt-6 sm:px-10 lg:justify-center lg:px-14 xl:px-20">
        <div className="mb-10 flex items-center justify-between lg:hidden">
          <Logo />
          <ThemeToggle sync={false} />
        </div>
        <div className="absolute right-8 top-6 hidden lg:block">
          <ThemeToggle sync={false} />
        </div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="mx-auto w-full max-w-[400px] lg:mx-0"
        >
          <h1 className="text-balance text-[28px] font-semibold leading-tight tracking-[-0.035em] text-ink sm:text-[32px]">
            {title}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">{subtitle}</p>
          <div className="mt-7">{children}</div>
          <div className="mt-6 text-center text-[13px] text-muted sm:text-left">{footer}</div>
        </motion.div>
      </main>
    </div>
  );
}
