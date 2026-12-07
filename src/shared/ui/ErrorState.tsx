import { Button } from "./Button";

export interface ErrorStateProps {
  title: string;
  description?: string;
  retryLabel?: string;
  onRetry?: () => void;
}

export function ErrorState({
  title,
  description,
  retryLabel,
  onRetry,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-[var(--color-expense)] p-6"
    >
      <p className="font-semibold text-[var(--color-expense)]">{title}</p>
      {description && <p className="mt-1 text-sm">{description}</p>}
      {onRetry && retryLabel && (
        <Button variant="secondary" className="mt-4" onClick={onRetry}>
          {retryLabel}
        </Button>
      )}
    </div>
  );
}
