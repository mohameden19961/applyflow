import type { InterviewScope, InterviewWithApplication } from '@applyflow/shared';
import { useQuery } from '@tanstack/react-query';
import { CalendarPlus } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { Button } from '../components/button';
import { InterviewDialog } from '../components/interview-dialog';
import { InterviewItem } from '../components/interview-item';
import { EmptyState, ErrorState, LoadingRows, Page } from '../components/page';
import { cx } from '../lib/cx';
import { formatDayHeading, nearbyDay } from '../lib/format';
import { interviewsQuery } from '../lib/queries';

const SCOPES: { scope: InterviewScope; label: string }[] = [
  { scope: 'upcoming', label: 'Upcoming' },
  { scope: 'past', label: 'Past' },
];

export function InterviewsPage() {
  const [params, setParams] = useSearchParams();
  const [isScheduling, setIsScheduling] = useState(false);
  const scope: InterviewScope = params.get('view') === 'past' ? 'past' : 'upcoming';
  const { data, isError, error, refetch } = useQuery(interviewsQuery(scope));
  const days = Map.groupBy(data?.items ?? [], (item) => new Date(item.scheduledAt).toDateString());

  return (
    <Page
      title="Interviews"
      actions={
        <Button variant="primary" onClick={() => setIsScheduling(true)}>
          <CalendarPlus size={16} aria-hidden />
          Schedule interview
        </Button>
      }
    >
      <div role="group" aria-label="Show" className="mb-6 flex gap-1">
        {SCOPES.map((item) => (
          <button
            key={item.scope}
            type="button"
            aria-pressed={item.scope === scope}
            onClick={() => setParams(item.scope === 'past' ? { view: 'past' } : {})}
            className={cx(
              'h-8 rounded-lg px-3 font-medium transition-colors pointer-coarse:h-11',
              item.scope === scope ? 'bg-ink/8 text-ink' : 'text-ink-2 hover:bg-hover',
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {data ? (
        data.items.length > 0 ? (
          <div className="flex flex-col gap-8">
            {[...days].map(([day, items]) => (
              <Day key={day} items={items} />
            ))}
          </div>
        ) : scope === 'upcoming' ? (
          <EmptyState
            title="No interviews coming up"
            action={<Button onClick={() => setIsScheduling(true)}>Schedule interview</Button>}
          >
            When a company invites you, add the time, the meeting link and who you will talk to.
          </EmptyState>
        ) : (
          <EmptyState title="No past interviews">
            Interviews move here after they take place or are cancelled.
          </EmptyState>
        )
      ) : isError ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : (
        <LoadingRows rows={4} />
      )}

      {isScheduling && <InterviewDialog onClose={() => setIsScheduling(false)} />}
    </Page>
  );
}

function Day({ items }: { items: InterviewWithApplication[] }) {
  const [first] = items;
  if (!first) return null;
  const nearby = nearbyDay(first.scheduledAt);
  return (
    <section>
      <h2 className="border-b border-line pb-2 text-[15px] font-semibold">
        {nearby && <>{nearby} </>}
        <span className={cx(nearby && 'font-normal text-ink-2')}>
          {formatDayHeading(first.scheduledAt)}
        </span>
      </h2>
      <ul className="divide-y divide-line">
        {items.map((interview) => (
          <InterviewItem key={interview.id} interview={interview} />
        ))}
      </ul>
    </section>
  );
}
