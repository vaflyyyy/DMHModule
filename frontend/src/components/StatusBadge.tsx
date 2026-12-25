export type BadgeTone = 'success' | 'info' | 'warning' | 'danger' | 'neutral' | 'teal';

export function StatusBadge({
  label,
  tone = 'neutral',
}: {
  label: string;
  tone?: BadgeTone;
}) {
  return <span className={`badge badge-${tone}`}>{label}</span>;
}
