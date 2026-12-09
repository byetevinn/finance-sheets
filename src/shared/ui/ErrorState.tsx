import { Button } from "./Button";
import { CircleAlert } from "./icons";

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
      className="rounded-[var(--radius-lg)] border border-[var(--color-expense)] bg-[var(--tint-expense)] p-6"
    >
      <p className="flex items-center gap-2 font-semibold text-[var(--color-expense)]">
        <CircleAlert size={18} aria-hidden="true" />
        {title}
      </p>
      {description && <p className="mt-1 text-sm">{description}</p>}
      {onRetry && retryLabel && (
        <Button variant="secondary" className="mt-4" onClick={onRetry}>
          {retryLabel}
        </Button>
      )}
    </div>
  );
}
