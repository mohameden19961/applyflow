import type { DashboardStats } from '@applyflow/shared';
import { useState } from 'react';
import { Button } from '../../components/button';
import { Section } from '../../components/page';
import { cx } from '../../lib/cx';
import { formatCalendarDate, plural } from '../../lib/format';
import { axisTicks } from '../../lib/ticks';

type Week = DashboardStats['weekly'][number];

/** Applications sent per week. */
export function WeeklyChart({ weekly }: { weekly: Week[] }) {
  const [asTable, setAsTable] = useState(false);
  const total = weekly.reduce((sum, week) => sum + week.count, 0);

  return (
    <Section
      title="Applications sent"
      description={`${total.toLocaleString()} in the last ${weekly.length} weeks`}
      actions={
        total > 0 && (
          <Button variant="ghost" className="-mr-3 h-8" onClick={() => setAsTable(!asTable)}>
            {asTable ? 'Show chart' : 'Show table'}
          </Button>
        )
      }
    >
      {total === 0 ? (
        <p className="flex h-40 items-center justify-center rounded-xl bg-hover px-6 text-center text-ink-2">
          Applications appear here once they are marked as Applied.
        </p>
      ) : asTable ? (
        <WeekTable weekly={weekly} />
      ) : (
        <WeekColumns weekly={weekly} />
      )}
    </Section>
  );
}

function WeekColumns({ weekly }: { weekly: Week[] }) {
  const ticks = axisTicks(Math.max(...weekly.map((week) => week.count)));
  const top = ticks.at(-1) ?? 1;
  const last = weekly.length - 1;

  return (
    <figure>
      <figcaption className="sr-only">
        Column chart of applications sent per week. The same numbers are available with the Show
        table button.
      </figcaption>
      <div aria-hidden className="flex text-[12px] text-ink-3">
        <div className="relative mr-2 h-60 w-5">
          {ticks.map((tick) => (
            <span
              key={tick}
              className="absolute right-0 translate-y-1/2 leading-none"
              style={{ bottom: `${(tick / top) * 100}%` }}
            >
              {tick}
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div className="relative h-60">
            {ticks.map((tick) => (
              <span
                key={tick}
                className={cx(
                  'absolute inset-x-0 h-px',
                  tick === 0 ? 'bg-line-strong/70' : 'bg-line',
                )}
                style={{ bottom: `${(tick / top) * 100}%` }}
              />
            ))}
            <div className="absolute inset-0 flex">
              {weekly.map((week) => (
                <div
                  key={week.weekStart}
                  className="group relative flex h-full flex-1 items-end justify-center px-px"
                >
                  <span
                    className="w-full max-w-6 rounded-t bg-applied transition-[filter] group-hover:brightness-110"
                    style={{ height: `${(week.count / top) * 100}%` }}
                  />
                  <span
                    className="pointer-events-none absolute left-1/2 z-10 mb-2 hidden -translate-x-1/2 rounded-lg border border-line bg-raised px-3 py-2 text-center whitespace-nowrap shadow-lg group-hover:block"
                    style={{ bottom: `${(week.count / top) * 100}%` }}
                  >
                    <strong className="block text-sm font-semibold text-ink">
                      {plural(week.count, 'application')}
                    </strong>
                    Week of {formatCalendarDate(week.weekStart)}
                  </span>
                </div>
              ))}
            </div>
          </div>
          <div className="mt-2 flex">
            {weekly.map((week, index) => (
              <span key={week.weekStart} className="relative h-4 flex-1">
                {/* Every third label, counted back from the current week. */}
                {(last - index) % 3 === 0 && (
                  <span
                    className={cx(
                      'absolute whitespace-nowrap',
                      index === last ? 'right-0' : 'left-1/2 -translate-x-1/2',
                    )}
                  >
                    {index === last ? 'This week' : formatCalendarDate(week.weekStart)}
                  </span>
                )}
              </span>
            ))}
          </div>
        </div>
      </div>
    </figure>
  );
}

const WeekTable = ({ weekly }: { weekly: Week[] }) => (
  <table className="w-full">
    <thead>
      <tr className="border-b border-line text-left text-[13px] text-ink-3">
        <th scope="col" className="py-1.5 font-medium">
          Week starting
        </th>
        <th scope="col" className="py-1.5 text-right font-medium">
          Applications sent
        </th>
      </tr>
    </thead>
    <tbody>
      {weekly.toReversed().map((week) => (
        <tr key={week.weekStart} className="border-b border-line last:border-0">
          <td className="py-1.5">{formatCalendarDate(week.weekStart)}</td>
          <td className="py-1.5 text-right">{week.count}</td>
        </tr>
      ))}
    </tbody>
  </table>
);
