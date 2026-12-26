import React, { useEffect } from 'react';
import { X, AlertCircle } from 'lucide-react';

export type BadgeTone = 'neutral' | 'coral' | 'success' | 'warning' | 'danger' | 'info' | 'dark';

export const StatusBadge: React.FC<{ label: string; tone?: BadgeTone; className?: string }> = ({
  label,
  tone,
  className = '',
}) => {
  const resolvedTone = tone ?? inferTone(label);
  const styles: Record<BadgeTone, string> = {
    neutral: 'bg-chalk-200/80 text-chalk-700 border-chalk-300 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700',
    coral: 'bg-coral-50 text-coral-700 border-coral-200 dark:bg-coral-500/15 dark:text-coral-300 dark:border-coral-500/30',
    success: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
    warning: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
    danger: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
    info: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30',
    dark: 'bg-ink-900 text-white border-ink-800 dark:bg-zinc-100 dark:text-ink-900 dark:border-zinc-200',
  };

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ${styles[resolvedTone]} ${className}`}
    >
      {label}
    </span>
  );
};

function inferTone(label: string): BadgeTone {
  const l = label.toLowerCase();
  if (['approved', 'completed', 'delivered', 'paid', 'available', 'active'].includes(l)) return 'success';
  if (['rejected', 'out of stock', 'cancelled', 'unpaid', 'overdue'].includes(l)) return 'danger';
  if (['revision required', 'low stock', 'on hold', 'partial', 'partially shipped'].includes(l)) return 'warning';
  if (['in review', 'in production', 'in sampling', 'dispatched'].includes(l)) return 'info';
  if (['ready to dispatch', 'confirmed', 'packing', 'requested'].includes(l)) return 'coral';
  return 'neutral';
}

export const Card: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className = '',
}) => (
  <div
    className={`rounded-xl border border-chalk-200 bg-white shadow-[0_1px_2px_rgba(18,18,20,0.03)] dark:border-zinc-800 dark:bg-ink-850 ${className}`}
  >
    {children}
  </div>
);

export const Button: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
    size?: 'sm' | 'md' | 'lg';
  }
> = ({ variant = 'primary', size = 'md', className = '', type = 'button', ...props }) => {
  const variants: Record<string, string> = {
    primary:
      'bg-coral-500 text-white hover:bg-coral-600 active:bg-coral-700 border border-coral-600/20 shadow-xs disabled:opacity-50',
    secondary:
      'bg-ink-900 text-white hover:bg-ink-800 dark:bg-white dark:text-ink-900 dark:hover:bg-chalk-200 border border-transparent disabled:opacity-50',
    outline:
      'bg-white text-ink-900 hover:bg-chalk-100 border border-chalk-300 dark:bg-ink-850 dark:text-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800 disabled:opacity-50',
    ghost:
      'bg-transparent text-chalk-700 hover:bg-chalk-200/70 dark:text-zinc-300 dark:hover:bg-zinc-800 border border-transparent disabled:opacity-50',
    danger:
      'bg-rose-600 text-white hover:bg-rose-700 border border-rose-700/20 disabled:opacity-50',
  };
  const sizes: Record<string, string> = {
    sm: 'px-2.5 py-1.5 text-xs gap-1.5',
    md: 'px-3.5 py-2 text-xs.5 sm:text-sm gap-2',
    lg: 'px-4.5 py-2.5 text-sm gap-2',
  };
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center rounded-lg font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    />
  );
};

export const Field: React.FC<{
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}> = ({ label, required, error, hint, children }) => (
  <div className="space-y-1">
    <label className="block text-xs font-semibold text-chalk-700 dark:text-zinc-300">
      {label}
      {required && <span className="ml-0.5 text-coral-500">*</span>}
    </label>
    {children}
    {error ? (
      <p className="flex items-center gap-1 text-[11px] font-medium text-rose-600 dark:text-rose-400">
        <AlertCircle className="h-3 w-3 shrink-0" />
        {error}
      </p>
    ) : hint ? (
      <p className="text-[11px] text-chalk-500 dark:text-zinc-500">{hint}</p>
    ) : null}
  </div>
);

export const inputClass =
  'w-full rounded-lg border border-chalk-300 bg-white px-3 py-2 text-sm text-ink-900 placeholder:text-chalk-400 focus:border-coral-500 focus:outline-none focus:ring-2 focus:ring-coral-500/20 dark:border-zinc-700 dark:bg-ink-900 dark:text-white dark:placeholder:text-zinc-500';

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidth?: 'md' | 'lg' | 'xl' | '2xl' | '4xl';
  children: React.ReactNode;
  footer?: React.ReactNode;
}> = ({ open, onClose, title, subtitle, maxWidth = 'xl', children, footer }) => {
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, onClose]);

  if (!open) return null;

  const widths: Record<string, string> = {
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl',
    '4xl': 'max-w-4xl',
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className={`flex max-h-[90vh] w-full flex-col rounded-2xl border border-chalk-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-ink-850 ${widths[maxWidth]}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-chalk-200 px-5 py-4 dark:border-zinc-800">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-ink-900 dark:text-white truncate">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-chalk-500 dark:text-zinc-400">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-chalk-500 hover:bg-chalk-100 hover:text-ink-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white cursor-pointer"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4 flex-1">{children}</div>
        {footer && (
          <div className="flex items-center justify-end gap-2 border-t border-chalk-200 bg-chalk-50 px-5 py-3 rounded-b-2xl dark:border-zinc-800 dark:bg-ink-900/60">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-chalk-300 bg-chalk-50/70 px-6 py-12 text-center dark:border-zinc-700 dark:bg-ink-900/40">
    <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-chalk-200/80 text-chalk-600 dark:bg-zinc-800 dark:text-zinc-400">
      {icon}
    </div>
    <h3 className="text-sm font-bold text-ink-900 dark:text-white">{title}</h3>
    <p className="mt-1 max-w-sm text-xs text-chalk-500 dark:text-zinc-400">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const PageHeader: React.FC<{
  title: string;
  subtitle: string;
  badge?: string;
  actions?: React.ReactNode;
}> = ({ title, subtitle, badge, actions }) => (
  <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
    <div className="min-w-0">
      <div className="flex items-center gap-2 flex-wrap">
        <h1 className="text-xl font-extrabold tracking-tight text-ink-900 dark:text-white sm:text-2xl">
          {title}
        </h1>
        {badge && <StatusBadge label={badge} tone="coral" />}
      </div>
      <p className="mt-0.5 text-xs sm:text-sm text-chalk-600 dark:text-zinc-400">{subtitle}</p>
    </div>
    {actions && <div className="flex items-center gap-2 flex-wrap">{actions}</div>}
  </div>
);
