export function LoadingState({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center gap-3 p-8 text-[var(--color-muted)]"
    >
      <span
        aria-hidden="true"
        className="size-5 animate-spin rounded-full border-2 border-[var(--color-border-subtle)] border-t-[var(--color-primary)]"
      />
      <span>{label}</span>
    </div>
  );
}
