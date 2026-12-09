const BARS = ["w-2/3", "w-full", "w-5/6"];

/** Status line plus neutral skeleton bars (opacity pulse only; static under reduced motion). */
export function LoadingState({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="grid gap-4 p-8 text-[var(--color-muted)]"
    >
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="size-5 animate-spin rounded-full border-2 border-[var(--color-border-subtle)] border-t-[var(--color-primary)] motion-reduce:animate-none"
        />
        <span>{label}</span>
      </div>
      <div aria-hidden="true" className="grid gap-3">
        {BARS.map((w) => (
          <span key={w} className={`fs-skeleton h-4 rounded-lg ${w}`} />
        ))}
      </div>
    </div>
  );
}
