import { APPLICATION_STATUSES, type ApplicationStatus } from '@applyflow/shared';
import { ChevronDown } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { cx } from '../lib/cx';
import { localToday } from '../lib/format';
import { STATUS_LABEL } from '../lib/labels';
import { useWrite } from '../lib/queries';
import { toast } from './toast';

const COLOR: Record<ApplicationStatus, string> = {
  WISHLIST: 'text-ink-3',
  APPLIED: 'text-applied',
  INTERVIEW: 'text-interview',
  OFFER: 'text-offer',
  REJECTED: 'text-ink-3',
};

/** A stage as a dial that fills up. The shape alone identifies it, without color. */
export function StatusIcon({ status, size = 16 }: { status: ApplicationStatus; size?: number }) {
  return (
    <svg
      viewBox="0 0 16 16"
      width={size}
      height={size}
      fill="none"
      aria-hidden
      className={cx('shrink-0', COLOR[status])}
    >
      {status === 'OFFER' || status === 'REJECTED' ? (
        <>
          <circle cx="8" cy="8" r="7" fill="currentColor" />
          <path
            d={status === 'OFFER' ? 'm5 8.2 2.1 2.1L11 6.2' : 'm5.7 5.7 4.6 4.6m0-4.6-4.6 4.6'}
            className="stroke-surface"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      ) : (
        <>
          <circle
            cx="8"
            cy="8"
            r="6.2"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeDasharray={status === 'WISHLIST' ? '2.43 2.43' : undefined}
          />
          {status === 'APPLIED' && <path d="M8 8V4.2A3.8 3.8 0 0 1 11.8 8Z" fill="currentColor" />}
          {status === 'INTERVIEW' && <path d="M8 4.2a3.8 3.8 0 0 1 0 7.6Z" fill="currentColor" />}
        </>
      )}
    </svg>
  );
}

export const StatusBadge = ({ status }: { status: ApplicationStatus }) => (
  <span className="inline-flex items-center gap-2 whitespace-nowrap">
    <StatusIcon status={status} />
    {STATUS_LABEL[status]}
  </span>
);

interface StatusOwner {
  id: string;
  title: string;
  status: ApplicationStatus;
  appliedAt: string | null;
}

export function useChangeStatus({ id, appliedAt }: Pick<StatusOwner, 'id' | 'appliedAt'>) {
  const write = useWrite((status: ApplicationStatus) =>
    api(`/applications/${id}`, {
      method: 'PATCH',
      body: {
        status,
        // The server would use the date in UTC, which can be a day off.
        ...(!appliedAt &&
          ['APPLIED', 'INTERVIEW', 'OFFER'].includes(status) && { appliedAt: localToday() }),
      },
    }),
  );
  return {
    pendingStatus: write.isPending ? write.variables : null,
    changeStatus: (status: ApplicationStatus) =>
      write.mutate(status, {
        onSuccess: () => toast(`Moved to ${STATUS_LABEL[status]}`),
        onError: (error) => toast(errorMessage(error), { isError: true }),
      }),
  };
}

/** A native select, dressed as the badge it changes. */
export function StatusSelect({ application }: { application: StatusOwner }) {
  const { pendingStatus, changeStatus } = useChangeStatus(application);
  const status = pendingStatus ?? application.status;
  return (
    <span className="relative -ml-2 inline-flex items-center rounded-lg hover:bg-hover has-focus-visible:outline-2 has-focus-visible:outline-offset-1 has-focus-visible:outline-accent">
      <span className="pointer-events-none absolute left-2">
        <StatusIcon status={status} />
      </span>
      <select
        aria-label={`Status of ${application.title}`}
        value={status}
        disabled={pendingStatus !== null}
        onChange={(event) => changeStatus(event.target.value as ApplicationStatus)}
        className="h-8 appearance-none rounded-lg bg-transparent pr-7 pl-8 outline-none pointer-coarse:h-11"
      >
        {APPLICATION_STATUSES.map((value) => (
          <option key={value} value={value} className="bg-raised">
            {STATUS_LABEL[value]}
          </option>
        ))}
      </select>
      <ChevronDown
        size={14}
        aria-hidden
        className="pointer-events-none absolute right-2 text-ink-3"
      />
    </span>
  );
}
