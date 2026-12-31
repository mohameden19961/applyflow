import type { Activity } from '@applyflow/shared';
import { CalendarDays, MessageSquare, PencilLine, type LucideIcon } from 'lucide-react';
import { formatDateTime, formatRelative } from '../lib/format';
import { FIELD_LABEL, INTERVIEW_TYPE_LABEL, STATUS_LABEL } from '../lib/labels';
import { StatusIcon } from './status';

const list = new Intl.ListFormat('en', { type: 'conjunction' });

/** One history entry as a sentence. */
export function describeActivity(activity: Activity): string {
  const { type, fromStatus, toStatus, changedFields, interviewType, interviewAt } = activity;
  const interview = interviewType ? INTERVIEW_TYPE_LABEL[interviewType].toLowerCase() : 'interview';
  const when = interviewAt ? formatDateTime(interviewAt) : '';
  switch (type) {
    case 'CREATED':
      return toStatus === 'WISHLIST' || !toStatus
        ? 'Added to Wishlist'
        : `Added as ${STATUS_LABEL[toStatus]}`;
    case 'STATUS_CHANGED':
      return `Moved from ${STATUS_LABEL[fromStatus ?? 'WISHLIST']} to ${STATUS_LABEL[toStatus ?? 'WISHLIST']}`;
    case 'UPDATED':
      return `Updated ${list.format(changedFields.map((field) => FIELD_LABEL[field] ?? field))}`;
    case 'NOTE':
      return 'Added a note';
    case 'INTERVIEW_SCHEDULED':
      return `Scheduled a ${interview} for ${when}`.replace('a interview', 'an interview');
    case 'INTERVIEW_UPDATED':
      return `Updated the ${interview} on ${when}`;
    case 'INTERVIEW_COMPLETED':
      return `Completed the ${interview} from ${when}`;
    case 'INTERVIEW_CANCELLED':
      return `Cancelled the ${interview} planned for ${when}`;
    case 'INTERVIEW_REMOVED':
      return `Deleted the ${interview} on ${when}`;
  }
}

export function ActivityIcon({ activity }: { activity: Activity }) {
  if (activity.toStatus) return <StatusIcon status={activity.toStatus} />;
  const Icon: LucideIcon =
    activity.type === 'NOTE'
      ? MessageSquare
      : activity.type === 'UPDATED'
        ? PencilLine
        : CalendarDays;
  return <Icon size={15} aria-hidden className="text-ink-3" />;
}

/** The full history of one application. */
export function ActivityList({ activities }: { activities: Activity[] }) {
  return (
    <ol>
      {activities.map((activity, index) => (
        <li key={activity.id} className="relative flex gap-3 pb-5 last:pb-0">
          {index < activities.length - 1 && (
            <span aria-hidden className="absolute top-6 bottom-1 left-[7.5px] w-px bg-line" />
          )}
          <span className="flex h-5 w-4 shrink-0 items-center justify-center">
            <ActivityIcon activity={activity} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="leading-5">{describeActivity(activity)}</p>
            {activity.note && (
              <p className="mt-1.5 rounded-lg bg-hover px-3 py-2 leading-relaxed break-words whitespace-pre-line">
                {activity.note}
              </p>
            )}
            <p className="mt-0.5 text-[13px] text-ink-3">
              <time dateTime={activity.createdAt} title={formatDateTime(activity.createdAt)}>
                {formatRelative(activity.createdAt)}
              </time>
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}
