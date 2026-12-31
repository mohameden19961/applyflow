import { APPLICATION_STATUSES, type ApplicationStatus } from '@applyflow/shared';
import { Link } from 'react-router';
import { StatusIcon } from '../../components/status';
import { STATUS_LABEL } from '../../lib/labels';

const FILL: Record<ApplicationStatus, string> = {
  WISHLIST: 'var(--line-strong)',
  APPLIED: 'var(--applied)',
  INTERVIEW: 'var(--interview)',
  OFFER: 'var(--offer)',
  REJECTED: 'var(--line)',
};

interface Props {
  byStatus: Record<ApplicationStatus, number>;
  total: number;
}

/** The five stages with their counts, and a bar showing how the total splits. */
export function Pipeline({ byStatus, total }: Props) {
  return (
    <section aria-label={`Pipeline, ${total} applications`}>
      <div className="rounded-xl border border-line">
        <ul className="grid grid-cols-5 divide-x divide-line">
          {APPLICATION_STATUSES.map((status) => (
            <li key={status} className="min-w-0">
              <Link
                to={`/applications?status=${status}`}
                className="flex flex-col gap-2 px-2 py-4 outline-offset-[-4px] hover:bg-hover max-sm:items-center sm:px-5"
              >
                <span className="flex items-center gap-2 text-ink-2 max-sm:flex-col max-sm:gap-1.5 max-sm:text-[11px]">
                  <StatusIcon status={status} />
                  {STATUS_LABEL[status]}
                </span>
                <span className="text-2xl font-semibold sm:text-3xl">{byStatus[status]}</span>
              </Link>
            </li>
          ))}
        </ul>
        <div aria-hidden className="flex h-2 gap-0.5 overflow-hidden rounded-b-[11px]">
          {APPLICATION_STATUSES.filter((status) => byStatus[status] > 0).map((status) => (
            <span key={status} style={{ flexGrow: byStatus[status], background: FILL[status] }} />
          ))}
        </div>
      </div>
    </section>
  );
}
