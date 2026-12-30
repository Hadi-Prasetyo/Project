type Tone = 'emerald' | 'amber' | 'rose' | 'sky' | 'neutral';

interface StatusBadgeProps {
  label: string;
  tone?: Tone;
}

const toneStyles: Record<Tone, { bg: string; fg: string; dot: string }> = {
  emerald: {
    bg: 'var(--status-emerald-bg)',
    fg: 'var(--status-emerald-fg)',
    dot: 'var(--status-emerald)',
  },
  amber: {
    bg: 'var(--status-amber-bg)',
    fg: 'var(--status-amber-fg)',
    dot: 'var(--status-amber)',
  },
  rose: {
    bg: 'var(--status-rose-bg)',
    fg: 'var(--status-rose-fg)',
    dot: 'var(--status-rose)',
  },
  sky: {
    bg: 'var(--status-sky-bg)',
    fg: 'var(--status-sky-fg)',
    dot: 'var(--status-sky)',
  },
  neutral: {
    bg: 'var(--bg-subtle)',
    fg: 'var(--text-secondary)',
    dot: 'var(--text-muted)',
  },
};

export function resolveStatusTone(status: string): Tone {
  switch (status) {
    case 'ON_TIME':
    case 'APPROVED':
    case 'PAID':
    case 'VALID':
      return 'emerald';
    case 'DRAFT':
    case 'PENDING':
    case 'MENUNGGU_SINYAL':
      return 'amber';
    case 'LATE':
    case 'EARLY_OUT':
    case 'MOCK_GPS':
    case 'OUT_OF_RADIUS':
      return 'rose';
    case 'IZIN':
    case 'SAKIT':
    case 'CUTI':
    case 'LIBUR':
      return 'sky';
    default:
      return 'neutral';
  }
}

export function StatusBadge({ label, tone }: StatusBadgeProps) {
  const resolved = tone ?? resolveStatusTone(label);
  const style = toneStyles[resolved];

  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold tracking-wide"
      style={{ backgroundColor: style.bg, color: style.fg }}
    >
      <span
        className="h-1.5 w-1.5 rounded-full"
        style={{ backgroundColor: style.dot }}
        aria-hidden="true"
      />
      {label.replace(/_/g, ' ')}
    </span>
  );
}
