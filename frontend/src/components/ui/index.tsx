import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react';

export interface CardProps {
  children: ReactNode;
  hero?: boolean;
  className?: string;
  ariaLabel?: string;
}

/**
 * Primary surface container following Law of Common Region.
 */
export function Card({ children, hero = false, className = '', ariaLabel }: CardProps) {
  return (
    <section
      className={`card ${hero ? 'card-hero' : ''} ${className}`.trim()}
      aria-label={ariaLabel}
    >
      {children}
    </section>
  );
}

export function SubCard({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={`subcard ${className}`.trim()}>{children}</div>;
}

export type BadgeTone = 'neutral' | 'good' | 'warn' | 'bad' | 'accent' | 'secondary';

export function Badge({
  children,
  tone = 'neutral',
  className = '',
}: {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  const toneClass = tone === 'neutral' ? '' : `badge-${tone}`;
  return <span className={`badge ${toneClass} ${className}`.trim()}>{children}</span>;
}

export interface KpiCardProps {
  label: string;
  value: string;
  meta?: string;
  tone?: 'default' | 'good' | 'warn' | 'bad';
  badge?: { label: string; tone?: BadgeTone };
  className?: string;
}

/**
 * Scannable KPI display card with tabular numerals and optional status badge.
 */
export function KpiCard({
  label,
  value,
  meta,
  tone = 'default',
  badge,
  className = '',
}: KpiCardProps) {
  const valueColor =
    tone === 'good'
      ? 'var(--success)'
      : tone === 'warn'
        ? 'var(--warning)'
        : tone === 'bad'
          ? 'var(--error)'
          : undefined;

  return (
    <div className={`kpi-card ${className}`.trim()}>
      <div className="kpi-header-row">
        <span className="kpi-label">{label}</span>
        {badge && <Badge tone={badge.tone ?? 'neutral'}>{badge.label}</Badge>}
      </div>
      <div className="kpi-value tabular-nums" style={valueColor ? { color: valueColor } : undefined}>
        {value}
      </div>
      {meta && <div className="kpi-meta">{meta}</div>}
    </div>
  );
}

export interface ActionButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'primary' | 'secondary' | 'danger' | 'danger-outline' | 'ghost';
  size?: 'md' | 'sm';
  loading?: boolean;
  icon?: ReactNode;
}

/**
 * Button with Doherty-threshold loading state and double-tap protection.
 */
export function ActionButton({
  variant = 'default',
  size = 'md',
  loading = false,
  icon,
  disabled,
  children,
  className = '',
  type = 'button',
  ...rest
}: ActionButtonProps) {
  const variantClass = variant === 'default' ? '' : `btn-${variant}`;
  const sizeClass = size === 'sm' ? 'btn-sm' : '';
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`btn ${variantClass} ${sizeClass} ${className}`.trim()}
      {...rest}
    >
      {loading ? (
        <span className="btn-spinner" aria-hidden="true" />
      ) : (
        icon && <span className="btn-icon-slot" aria-hidden="true">{icon}</span>
      )}
      <span>{children}</span>
    </button>
  );
}

export interface ProgressBarProps {
  value: number;
  max: number;
  label: string;
  tone?: 'good' | 'warn' | 'bad';
  showPercent?: boolean;
}

/**
 * Goal-gradient progress indicator with accessible ARIA attributes.
 */
export function ProgressBar({
  value,
  max,
  label,
  tone = 'good',
  showPercent = false,
}: ProgressBarProps) {
  const safeMax = max > 0 ? max : 1;
  const pct = Math.max(0, Math.min(100, Math.round((value / safeMax) * 100)));

  return (
    <div className="progress-wrap">
      {(label || showPercent) && (
        <div className="progress-header">
          <span className="muted">{label}</span>
          {showPercent && <span className="tabular-nums progress-pct">{pct}%</span>}
        </div>
      )}
      <div
        className="progress-track"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
      >
        <div
          className={`progress-fill progress-fill--${tone}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state">
      {icon && (
        <div className="empty-state-icon" aria-hidden="true">
          {icon}
        </div>
      )}
      <div className="empty-state-title">{title}</div>
      {description && <p className="muted empty-state-desc">{description}</p>}
      {action && <div className="empty-state-action">{action}</div>}
    </div>
  );
}

export interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  id: string;
  label: string;
  unitPrefix?: string;
  hint?: string;
  error?: string;
  wrapperClassName?: string;
}

/**
 * Accessible form field with tight label proximity, optional unit prefix, and inline error.
 */
export function Field({
  id,
  label,
  unitPrefix,
  hint,
  error,
  className = '',
  wrapperClassName = '',
  ...rest
}: FieldProps) {
  const errorId = error ? `${id}-error` : undefined;
  const hintId = hint && !error ? `${id}-hint` : undefined;

  return (
    <div className={`field ${wrapperClassName}`.trim()}>
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      {unitPrefix ? (
        <div className={`input-unit-group ${error ? 'input-unit-group--error' : ''}`}>
          <span className="input-unit-slot" aria-hidden="true">
            {unitPrefix}
          </span>
          <input
            id={id}
            className={className}
            aria-invalid={error ? true : undefined}
            aria-describedby={errorId ?? hintId}
            {...rest}
          />
        </div>
      ) : (
        <input
          id={id}
          className={className}
          aria-invalid={error ? true : undefined}
          aria-describedby={errorId ?? hintId}
          {...rest}
        />
      )}
      {error && (
        <span id={errorId} className="field-error" role="alert">
          {error}
        </span>
      )}
      {hint && !error && (
        <span id={hintId} className="field-hint">
          {hint}
        </span>
      )}
    </div>
  );
}

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

export function SegmentedPills<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  className = '',
}: {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (next: T) => void;
  ariaLabel: string;
  className?: string;
}) {
  return (
    <div className={`segmented ${className}`.trim()} role="group" aria-label={ariaLabel}>
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            className={`segmented-btn ${active ? 'active' : ''}`}
            aria-pressed={active}
            onClick={() => onChange(opt.value)}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
