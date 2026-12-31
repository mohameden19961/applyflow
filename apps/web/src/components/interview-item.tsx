import type { Interview, InterviewStatus, InterviewWithApplication } from '@applyflow/shared';
import { Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { api, errorMessage } from '../lib/api';
import { cx } from '../lib/cx';
import { formatDate, formatTime, hasEnded, isLink } from '../lib/format';
import { INTERVIEW_STATUS_LABEL, INTERVIEW_TYPE_LABEL } from '../lib/labels';
import { useWrite } from '../lib/queries';
import { Button, IconButton } from './button';
import { ConfirmDialog } from './dialog';
import { InterviewDialog } from './interview-dialog';
import { toast } from './toast';

interface Props {
  interview: Interview | InterviewWithApplication;
  /** For lists that are not already grouped by day. */
  showDate?: boolean;
}

export function InterviewItem({ interview, showDate = false }: Props) {
  const [dialog, setDialog] = useState<'edit' | 'delete' | null>(null);
  const close = () => setDialog(null);
  const setStatus = useWrite((status: InterviewStatus) =>
    api(`/interviews/${interview.id}`, { method: 'PATCH', body: { status } }),
  );
  const remove = useWrite(() => api(`/interviews/${interview.id}`, { method: 'DELETE' }));

  const start = new Date(interview.scheduledAt);
  const type = INTERVIEW_TYPE_LABEL[interview.type];
  const needsOutcome =
    interview.status === 'SCHEDULED' && hasEnded(interview.scheduledAt, interview.durationMinutes);
  const application = 'application' in interview ? interview.application : null;

  const resolve = (status: InterviewStatus) =>
    setStatus.mutate(status, {
      onSuccess: () => toast(`Marked as ${INTERVIEW_STATUS_LABEL[status].toLowerCase()}`),
      onError: (error) => toast(errorMessage(error), { isError: true }),
    });

  return (
    <li className="flex gap-4 py-4">
      <div className="w-20 shrink-0">
        <p className="font-medium">
          <time dateTime={interview.scheduledAt}>
            {showDate ? formatDate(start) : formatTime(interview.scheduledAt)}
          </time>
        </p>
        <p className="text-[13px] text-ink-3">
          {showDate ? formatTime(interview.scheduledAt) : `${interview.durationMinutes} min`}
        </p>
      </div>
      <div className="min-w-0 flex-1">
        <p className={cx('font-medium', interview.status === 'CANCELLED' && 'line-through')}>
          {type}
        </p>
        {application && (
          <p className="truncate text-ink-2">
            <Link
              to={`/applications/${application.id}`}
              className="underline decoration-line-strong/50 underline-offset-3 hover:decoration-ink"
            >
              {application.title}
            </Link>{' '}
            at {application.company.name}
          </p>
        )}
        {(interview.location || interview.interviewers) && (
          <p className="mt-1 text-[13px] break-words text-ink-2">
            {interview.location &&
              (isLink(interview.location) ? (
                <a
                  href={interview.location}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-accent hover:underline"
                >
                  Open meeting link
                </a>
              ) : (
                interview.location
              ))}
            {interview.location && interview.interviewers && ' · '}
            {interview.interviewers && `With ${interview.interviewers}`}
          </p>
        )}
        {interview.notes && (
          <p className="mt-1.5 text-[13px] leading-relaxed break-words whitespace-pre-line text-ink-2">
            {interview.notes}
          </p>
        )}
        {interview.status !== 'SCHEDULED' && (
          <p className="mt-1 text-[13px] text-ink-3">{INTERVIEW_STATUS_LABEL[interview.status]}</p>
        )}
        {needsOutcome && (
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <span className="mr-1 text-[13px] text-ink-2">Did this take place?</span>
            <Button
              className="h-8"
              disabled={setStatus.isPending}
              onClick={() => resolve('COMPLETED')}
            >
              Yes, completed
            </Button>
            <Button
              className="h-8"
              variant="ghost"
              disabled={setStatus.isPending}
              onClick={() => resolve('CANCELLED')}
            >
              No, cancelled
            </Button>
          </div>
        )}
      </div>
      <div className="flex shrink-0">
        <IconButton label={`Edit ${type.toLowerCase()}`} onClick={() => setDialog('edit')}>
          <Pencil size={15} aria-hidden />
        </IconButton>
        <IconButton label={`Delete ${type.toLowerCase()}`} onClick={() => setDialog('delete')}>
          <Trash2 size={15} aria-hidden />
        </IconButton>
      </div>
      {dialog === 'edit' && <InterviewDialog interview={interview} onClose={close} />}
      {dialog === 'delete' && (
        <ConfirmDialog
          title="Delete this interview?"
          confirmLabel="Delete interview"
          onClose={close}
          onConfirm={async () => {
            await remove.mutateAsync(undefined);
            toast('Interview deleted');
          }}
        >
          Its notes are deleted too. To keep a record that it was called off, edit it and set the
          status to Cancelled instead.
        </ConfirmDialog>
      )}
    </li>
  );
}
