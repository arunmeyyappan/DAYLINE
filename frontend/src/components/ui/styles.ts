import { cn } from '../../utils/cn';

/* ============================================
   Reusable Tailwind Class Combinations
   ============================================ */

export const btn = 'inline-flex items-center justify-center gap-2 font-medium rounded-button transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed';

export const btnPrimary = 'bg-accent-primary text-white border-accent-primary hover:bg-accent-secondary hover:border-accent-secondary focus-visible:ring-accent-primary/30';

export const btnSecondary = 'bg-surface-secondary text-text-primary border-border hover:bg-border focus-visible:ring-border';

export const btnGhost = 'bg-transparent text-text-primary hover:bg-surface-secondary focus-visible:ring-border';

export const btnDanger = 'bg-danger text-white border-danger hover:opacity-90 focus-visible:ring-danger/30';

export const btnOutline = 'bg-transparent text-accent-primary border-accent-primary hover:bg-accent-primary hover:text-white focus-visible:ring-accent-primary/30';

export const btnSm = 'px-3 py-1.5 text-sm gap-1.5';

export const btnLg = 'px-6 py-3 text-base gap-2.5';

export const btnIcon = 'p-2 rounded-full';

export const input = 'w-full px-3.5 py-2.5 text-body text-text-primary bg-surface border border-border rounded-input transition-all duration-150 placeholder:text-text-secondary/60 focus:outline-none focus:border-accent-primary focus:ring-3 focus:ring-accent-primary/30 disabled:opacity-50 disabled:cursor-not-allowed';

export const inputError = 'border-danger focus:border-danger focus:ring-danger/30';

export const label = 'block text-body-sm font-medium text-text-primary mb-1.5';

export const card = 'bg-surface border border-border rounded-card shadow-card';

export const surfaceCard = 'bg-surface border border-border rounded-card';

export const surfaceElevated = 'bg-surface border border-border rounded-card shadow-elevated';

export const glassCard = 'backdrop-blur-xl bg-white/70 dark:bg-dark-surface/70 border border-white/30 dark:border-white/10 rounded-card shadow-card';

export const badge = 'inline-flex items-center px-2 py-0.5 text-[11px] font-semibold leading-none rounded-full uppercase tracking-wider';

export const badgePrimary = 'bg-accent-primary/15 text-accent-primary';

export const badgeSuccess = 'bg-success/15 text-success';

export const badgeWarning = 'bg-warning/15 text-warning';

export const badgeDanger = 'bg-danger/15 text-danger';

export const badgeNeutral = 'bg-surface-secondary text-text-secondary';

export const divider = 'h-px bg-border border-0';

export const container = 'w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8';

export const section = 'py-8 sm:py-12 lg:py-16';

export const pageTitle = 'text-heading-lg font-semibold text-text-primary';

export const pageSubtitle = 'text-body text-text-secondary mt-1';

export const cardTitle = 'text-heading-sm font-semibold text-text-primary';

export const cardSubtitle = 'text-body-sm text-text-secondary';

export const emptyState = 'flex flex-col items-center justify-center py-12 px-4 text-center';

export const emptyStateIcon = 'w-12 h-12 text-text-secondary/50 mb-4';

export const emptyStateTitle = 'text-heading-sm font-medium text-text-primary mb-1';

export const emptyStateDescription = 'text-body text-text-secondary max-w-sm';

export const skeleton = 'animate-pulse bg-gradient-to-r from-surface-secondary via-border to-surface-secondary bg-[length:200%_100%] rounded-md';

export const focusRing = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-accent-primary';

export const transitionBase = 'transition-all duration-150 ease-out';

export const transitionSpring = 'transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)]';

/* ============================================
   Layout Helpers
   ============================================ */

export const flexCenter = 'flex items-center justify-center';

export const flexBetween = 'flex items-center justify-between';

export const flexStart = 'flex items-center justify-start';

export const flexCol = 'flex flex-col';

export const flexColCenter = 'flex flex-col items-center justify-center';

export const gridAuto = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4';

export const gridAutoFit = (minWidth = '280px') => 
  `grid grid-cols-[repeat(auto-fill,minmax(${minWidth},1fr))] gap-4`;

export const stack = (space = '4') => `flex flex-col > * + *:mt-${space}`;

export const cluster = (gap = '2') => `flex flex-wrap gap-${gap} > *:flex-shrink-0`;

/* ============================================
   Typography Helpers
   ============================================ */

export const textDisplay = 'text-display-md font-bold tracking-tight';
export const textHeading = 'text-heading-lg font-semibold';
export const textTitle = 'text-heading-sm font-medium';
export const textBody = 'text-body text-text-secondary';
export const textBodyPrimary = 'text-body text-text-primary';
export const textSmall = 'text-body-sm text-text-secondary';
export const textSmallPrimary = 'text-body-sm text-text-primary';
export const textCaption = 'text-caption text-text-secondary';
export const textOverline = 'text-caption font-medium uppercase tracking-wider';

/* ============================================
   Spacing Helpers
   ============================================ */

export const space = {
  section: 'py-8 sm:py-12 lg:py-16',
  container: 'px-4 sm:px-6 lg:px-8',
  card: 'p-4 sm:p-6',
  cardSm: 'p-3',
  cardLg: 'p-6 sm:p-8',
};

/* ============================================
   Animation Helpers
   ============================================ */

export const animateIn = 'animate-fade-in animate-slide-up';
export const animateOut = 'animate-fade-out animate-scale-out';
export const hoverLift = 'hover:-translate-y-0.5 hover:shadow-elevated transition-transform duration-150';
export const hoverScale = 'hover:scale-[1.02] transition-transform duration-150';
export const tapScale = 'active:scale-[0.98] transition-transform duration-75';

/* ============================================
   Responsive Helpers
   ============================================ */

export const hideMobile = 'hidden sm:block';
export const hideDesktop = 'sm:hidden';
export const hideTablet = 'hidden md:block';
export const onlyMobile = 'block sm:hidden';
export const onlyTablet = 'hidden md:block lg:hidden';
export const onlyDesktop = 'hidden lg:block';

/* ============================================
   Safe Area Helpers
   ============================================ */

export const safeArea = 'pt-safe-top pb-safe-bottom pl-safe-left pr-safe-right';
export const safeTop = 'pt-safe-top';
export const safeBottom = 'pb-safe-bottom';

/* ============================================
   Print Helpers
   ============================================ */

export const noPrint = 'print:hidden';
export const onlyPrint = 'hidden print:block';