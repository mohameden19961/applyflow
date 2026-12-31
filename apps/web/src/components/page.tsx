import { useEffect, useEffectEvent, useState, type ReactNode } from 'react';
import { ApiError, errorMessage } from '../lib/api';
import { cx } from '../lib/cx';
import { Button, ButtonLink } from './button';

interface PageProps {
  title: string;
  /** Shown instead of `title`, which then only names the browser tab. */
  heading?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}

export function Page({ title, heading, actions, children }: PageProps) {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-5 sm:px-6 lg:px-10 lg:py-8">
      <title>{`${title} · ApplyFlow`}</title>
      <header className="mb-6 flex min-h-9 flex-wrap items-center justify-between gap-x-6 gap-y-3">
        {heading ?? <h1 className="text-xl font-semibold">{title}</h1>}
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </header>
      {children}
    </div>
  );
}

interface SectionProps {
  title: string;
  /** One line under the title. */
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
  children: ReactNode;
}

export function Section({ title, description, actions, className, children }: SectionProps) {
  return (
    <section className={cx('min-w-0', className)}>
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <h2 className="text-[15px] leading-8 font-semibold">{title}</h2>
          {description && <p className="-mt-1 text-[13px] text-ink-3">{description}</p>}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}

interface EmptyStateProps {
  title: string;
  children: ReactNode;
  art?: ReactNode;
  action?: ReactNode;
  /** `h1` when this is all there is on the page. */
  heading?: 'h1' | 'h2';
}

export function EmptyState(props: EmptyStateProps) {
  const { title, children, art, action, heading: Heading = 'h2' } = props;
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed border-line-strong/50 px-6 py-14 text-center">
      {art && <div className="mb-5">{art}</div>}
      <Heading className="text-base font-semibold">{title}</Heading>
      <p className="mt-1.5 max-w-sm leading-relaxed text-pretty text-ink-2">{children}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const isMissing = error instanceof ApiError && error.status === 404;
  return (
    <div role="alert">
      <EmptyState
        title={isMissing ? 'Nothing here' : 'This did not load'}
        action={
          isMissing ? (
            <ButtonLink to="/applications">Go to applications</ButtonLink>
          ) : (
            <Button onClick={onRetry}>Try again</Button>
          )
        }
      >
        {errorMessage(error)}
      </EmptyState>
    </div>
  );
}

/** Placeholder rows that hold the layout while data loads. */
export function LoadingRows({ rows = 6, className }: { rows?: number; className?: string }) {
  return (
    <div role="status" className={cx('flex flex-col gap-2', className)}>
      <span className="sr-only">Loading</span>
      {Array.from({ length: rows }, (_, index) => (
        <div
          key={index}
          className="h-12 rounded-lg bg-hover motion-safe:animate-pulse"
          style={{ opacity: 1 - index / (rows + 1) }}
        />
      ))}
    </div>
  );
}

interface SearchInputProps {
  label: string;
  /** The search in effect. It can change from outside, such as by clearing all filters. */
  value: string;
  onSearch: (value: string) => void;
}

/** A search box that waits for a pause in typing. */
export function SearchInput({ label, value, onSearch }: SearchInputProps) {
  const [text, setText] = useState(value);
  const [sent, setSent] = useState(value);
  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    setSeen(value);
    // Not an echo of what was typed here, so the box has to follow.
    if (value !== sent) {
      setText(value);
      setSent(value);
    }
  }

  const send = useEffectEvent((next: string) => {
    setSent(next);
    onSearch(next);
  });
  useEffect(() => {
    const next = text.trim();
    if (next === sent) return;
    const timer = setTimeout(() => send(next), 250);
    return () => clearTimeout(timer);
  }, [text, sent]);

  return (
    <input
      type="search"
      aria-label={label}
      placeholder={label}
      value={text}
      onChange={(event) => setText(event.target.value)}
      className="h-9 w-full rounded-lg border border-line-strong/60 bg-raised px-3 placeholder:text-ink-3 sm:w-72 pointer-coarse:h-11"
    />
  );
}
