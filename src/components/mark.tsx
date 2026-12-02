export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={className}>
      <circle cx="12" cy="16" r="7" fill="#9945ff" />
      <circle cx="22" cy="16" r="4.5" fill="#14f195" />
    </svg>
  );
}
