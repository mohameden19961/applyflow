import { APPLICATION_STATUSES, createNoteSchema, type ApplicationDetail } from '@applyflow/shared';
import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, CalendarPlus, Pencil, Trash2 } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ActivityList } from '../components/activity';
import { ApplicationDialog } from '../components/application-dialog';
import { Button } from '../components/button';
import { ConfirmDialog } from '../components/dialog';
import { FormError, TextAreaField } from '../components/field';
import { InterviewDialog } from '../components/interview-dialog';
import { InterviewItem } from '../components/interview-item';
import { ErrorState, LoadingRows, Page, Section } from '../components/page';
import { StatusIcon, useChangeStatus } from '../components/status';
import { toast } from '../components/toast';
import { api } from '../lib/api';
import { cx } from '../lib/cx';
import { useForm } from '../lib/form';
import { formatCalendarDate, formatDate, formatSalary, linkHost } from '../lib/format';
import { STATUS_LABEL, WORK_MODE_LABEL } from '../lib/labels';
import { applicationQuery, useWrite } from '../lib/queries';

export function ApplicationPage() {
  const { id = '' } = useParams();
  const { data, isError, error, refetch } = useQuery(applicationQuery(id));
  if (data) return <Detail application={data} />;
  return (
    <Page title="Application">
      {isError ? <ErrorState error={error} onRetry={() => void refetch()} /> : <LoadingRows />}
    </Page>
  );
}

function Detail({ application }: { application: ApplicationDetail }) {
  const navigate = useNavigate();
  const [dialog, setDialog] = useState<'edit' | 'delete' | 'interview' | null>(null);
  const close = () => setDialog(null);
  const remove = useWrite(() => api(`/applications/${application.id}`, { method: 'DELETE' }));

  return (
    <Page
      title={`${application.title} at ${application.company.name}`}
      heading={
        <div className="min-w-0">
          <h1 className="text-xl font-semibold break-words">{application.title}</h1>
          <p className="mt-0.5 text-ink-2">
            <Link
              to={`/companies/${application.company.id}`}
              className="underline decoration-line-strong/50 underline-offset-3 hover:decoration-ink"
            >
              {application.company.name}
            </Link>
          </p>
        </div>
      }
      actions={
        <>
          <Button onClick={() => setDialog('edit')}>
            <Pencil size={15} aria-hidden />
            Edit
          </Button>
          <Button variant="ghost" onClick={() => setDialog('delete')}>
            <Trash2 size={15} aria-hidden />
            Delete
          </Button>
        </>
      }
    >
      <StagePicker application={application} />

      <div className="mt-8 grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1fr)_17rem]">
        <div className="lg:order-2">
          <Properties application={application} />
        </div>
        <div className="flex min-w-0 flex-col gap-10">
          <Section
            title="Interviews"
            actions={
              <Button onClick={() => setDialog('interview')}>
                <CalendarPlus size={15} aria-hidden />
                Schedule
              </Button>
            }
          >
            {application.interviews.length === 0 ? (
              <p className="text-ink-2">None scheduled yet.</p>
            ) : (
              <ul className="divide-y divide-line border-y border-line">
                {application.interviews.map((interview) => (
                  <InterviewItem key={interview.id} interview={interview} showDate />
                ))}
              </ul>
            )}
          </Section>
          {application.notes && (
            <Section title="Notes">
              <LongText text={application.notes} />
            </Section>
          )}
          <Section title="Job description">
            {application.jobDescription ? (
              <LongText text={application.jobDescription} />
            ) : (
              <p className="text-ink-2">
                Not saved yet.{' '}
                <button
                  type="button"
                  onClick={() => setDialog('edit')}
                  className="font-medium text-ink underline underline-offset-3"
                >
                  Paste the posting
                </button>{' '}
                so you still have it when the listing is gone.
              </p>
            )}
          </Section>
          <Section title="Activity">
            <NoteForm id={application.id} />
            <ActivityList activities={application.activities} />
          </Section>
        </div>
      </div>

      {dialog === 'edit' && <ApplicationDialog application={application} onClose={close} />}
      {dialog === 'interview' && <InterviewDialog application={application} onClose={close} />}
      {dialog === 'delete' && (
        <ConfirmDialog
          title="Delete this application?"
          confirmLabel="Delete application"
          onClose={close}
          onConfirm={async () => {
            await remove.mutateAsync(undefined);
            toast('Application deleted');
            await navigate('/applications', { replace: true });
          }}
        >
          {application.title} at {application.company.name} is removed with its interviews, notes
          and history. This cannot be undone.
        </ConfirmDialog>
      )}
    </Page>
  );
}

/** Every stage as one row of buttons, so moving forward takes a single click. */
function StagePicker({ application }: { application: ApplicationDetail }) {
  const { pendingStatus, changeStatus } = useChangeStatus(application);
  const current = pendingStatus ?? application.status;
  return (
    <div
      role="group"
      aria-label="Status"
      className="grid grid-cols-5 divide-x divide-line overflow-hidden rounded-xl border border-line"
    >
      {APPLICATION_STATUSES.map((status) => (
        <button
          key={status}
          type="button"
          aria-pressed={status === current}
          disabled={pendingStatus !== null}
          onClick={() => status !== current && changeStatus(status)}
          className={cx(
            'flex h-11 items-center justify-center gap-2 font-medium outline-offset-[-4px] transition-colors max-sm:h-16 max-sm:flex-col max-sm:gap-1.5 max-sm:text-[11px]',
            status === current ? 'bg-ink/8 text-ink' : 'text-ink-3 hover:bg-hover hover:text-ink',
          )}
        >
          <StatusIcon status={status} />
          {STATUS_LABEL[status]}
        </button>
      ))}
    </div>
  );
}

function Properties({ application }: { application: ApplicationDetail }) {
  const { appliedAt, createdAt, jobUrl, location, source, workMode } = application;
  const rows: [label: string, value: ReactNode][] = [
    ['Applied', appliedAt && formatCalendarDate(appliedAt)],
    ['Work mode', WORK_MODE_LABEL[workMode]],
    ['Location', location],
    ['Salary', formatSalary(application)],
    ['Source', source],
    [
      'Posting',
      jobUrl && (
        <a
          href={jobUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex max-w-full items-center gap-1 font-medium text-accent hover:underline"
        >
          <span className="truncate">{linkHost(jobUrl)}</span>
          <ArrowUpRight size={14} aria-hidden className="shrink-0" />
        </a>
      ),
    ],
    ['Added', formatDate(new Date(createdAt))],
  ];
  return (
    <section aria-label="Details">
      <h2 className="mb-4 text-[15px] leading-8 font-semibold">Details</h2>
      <dl className="flex flex-col gap-3">
        {rows
          .filter(([, value]) => value !== null)
          .map(([label, value]) => (
            <div key={label} className="grid grid-cols-[6rem_minmax(0,1fr)] gap-3">
              <dt className="text-ink-3">{label}</dt>
              <dd className="break-words">{value}</dd>
            </div>
          ))}
      </dl>
    </section>
  );
}

const COLLAPSED_LENGTH = 1500;

/** User-written text with its line breaks, shortened until asked for. */
function LongText({ text }: { text: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const isLong = text.length > COLLAPSED_LENGTH;
  return (
    <div className="max-w-prose">
      <p className="leading-relaxed break-words whitespace-pre-line">
        {isLong && !isOpen ? `${text.slice(0, COLLAPSED_LENGTH).trimEnd()}…` : text}
      </p>
      {isLong && (
        <Button className="mt-3" aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}>
          {isOpen ? 'Show less' : 'Show all'}
        </Button>
      )}
    </div>
  );
}

function NoteForm({ id }: { id: string }) {
  const formRef = useRef<HTMLFormElement>(null);
  const add = useWrite((body: unknown) =>
    api(`/applications/${id}/notes`, { method: 'POST', body }),
  );
  const { errors, formError, isSubmitting, formProps } = useForm({
    schema: createNoteSchema,
    submit: async (data) => {
      await add.mutateAsync(data);
      formRef.current?.reset();
    },
  });
  return (
    <form ref={formRef} {...formProps} className="mb-6 flex flex-col items-start gap-2">
      <TextAreaField
        label="Add a note"
        name="body"
        rows={2}
        error={errors.body}
        placeholder="Who you spoke to, what happens next"
        className="w-full"
      />
      <FormError>{formError}</FormError>
      <Button type="submit" disabled={isSubmitting}>
        Add note
      </Button>
    </form>
  );
}
