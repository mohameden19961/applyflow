import type { DashboardStats, SourcePerformance } from '@applyflow/shared';
import type { ReactNode } from 'react';
import { Section } from '../../components/page';
import { percent } from '../../lib/format';

interface MeterProps {
  label: string;
  /** Between 0 and 1. */
  share: number;
  color: string;
  value: ReactNode;
  detail: ReactNode;
}

/** A named row with a bar. The numbers are always printed, so the bar is decoration. */
const Meter = ({ label, share, color, value, detail }: MeterProps) => (
  <li>
    <div className="mb-1.5 flex items-baseline justify-between gap-4">
      <span className="truncate font-medium">{label}</span>
      <span className="shrink-0">
        <span className="mr-2 text-[13px] text-ink-3">{detail}</span>
        <span className="inline-block min-w-9 text-right font-semibold">{value}</span>
      </span>
    </div>
    <div aria-hidden className="h-2 rounded-full bg-hover">
      <div
        className="h-full rounded-l-sm rounded-r-full"
        style={{ width: `${share * 100}%`, background: color }}
      />
    </div>
  </li>
);

/** How far submitted applications get. */
export function Conversion({ stats }: { stats: DashboardStats }) {
  const { submitted, reachedInterview, reachedOffer } = stats;
  return (
    <Section title="How far applications get" description="Including ones rejected later on">
      <ul className="flex flex-col gap-5">
        <Meter label="Sent" share={1} color="var(--applied)" detail="" value={submitted} />
        <Meter
          label="Reached an interview"
          share={reachedInterview / submitted}
          color="var(--interview)"
          detail={percent(reachedInterview, submitted)}
          value={reachedInterview}
        />
        <Meter
          label="Received an offer"
          share={reachedOffer / submitted}
          color="var(--offer)"
          detail={percent(reachedOffer, submitted)}
          value={reachedOffer}
        />
      </ul>
    </Section>
  );
}

const SHOWN = 5;

/** Interview rate per source, for the sources used most. */
export function Sources({ sources }: { sources: SourcePerformance[] }) {
  return (
    <Section title="Interview rate by source" description="Where sent applications came from">
      <ul className="flex flex-col gap-5">
        {sources.slice(0, SHOWN).map(({ source, submitted, reachedInterview }) => (
          <Meter
            key={source}
            label={source ?? 'No source set'}
            share={reachedInterview / submitted}
            color="var(--interview)"
            detail={`${reachedInterview} of ${submitted}`}
            value={percent(reachedInterview, submitted)}
          />
        ))}
      </ul>
    </Section>
  );
}
