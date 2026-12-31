import {
  createInterviewSchema,
  updateInterviewSchema,
  type ApplicationStatus,
  type Interview,
} from '@applyflow/shared';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { toNumber, useForm, type FormValues } from '../lib/form';
import { fromLocalInput, toLocalInput } from '../lib/format';
import { INTERVIEW_STATUS_LABEL, INTERVIEW_TYPE_LABEL } from '../lib/labels';
import { applicationsQuery, useWrite } from '../lib/queries';
import { Button } from './button';
import { Dialog, DialogBody, DialogFooter } from './dialog';
import { FormError, SelectField, TextAreaField, TextField, toOptions } from './field';
import { toast } from './toast';

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

const prepare = (values: FormValues) => ({
  ...values,
  scheduledAt: fromLocalInput(values.scheduledAt ?? ''),
  durationMinutes: toNumber(values.durationMinutes),
  advanceStatus: values.advanceStatus === 'on',
});

interface Props {
  /** The interview to edit; leave out to schedule one. */
  interview?: Interview;
  /** Preselects the application; leave out to let the user choose. */
  application?: { id: string; status: ApplicationStatus };
  onClose: () => void;
}

export function InterviewDialog({ interview, application, onClose }: Props) {
  const save = useWrite((body: unknown) =>
    interview
      ? api(`/interviews/${interview.id}`, { method: 'PATCH', body })
      : api('/interviews', { method: 'POST', body }),
  );
  const { errors, formError, isSubmitting, formProps } = useForm({
    schema: interview ? updateInterviewSchema : createInterviewSchema,
    prepare,
    submit: async (data) => {
      await save.mutateAsync(data);
      toast(interview ? 'Interview updated' : 'Interview scheduled');
      onClose();
    },
  });
  const canAdvance =
    !interview && (!application || ['WISHLIST', 'APPLIED'].includes(application.status));

  return (
    <Dialog title={interview ? 'Edit interview' : 'Schedule interview'} onClose={onClose}>
      <form {...formProps} className="flex min-h-0 flex-1 flex-col">
        <DialogBody>
          {!interview &&
            (application ? (
              <input type="hidden" name="applicationId" value={application.id} />
            ) : (
              <ApplicationPicker error={errors.applicationId} />
            ))}
          <SelectField
            label="Type"
            name="type"
            defaultValue={interview?.type ?? 'SCREENING'}
            options={toOptions(INTERVIEW_TYPE_LABEL)}
            error={errors.type}
          />
          {interview && (
            <SelectField
              label="Status"
              name="status"
              defaultValue={interview.status}
              options={toOptions(INTERVIEW_STATUS_LABEL)}
              error={errors.status}
            />
          )}
          <div className="grid grid-cols-[1fr_7rem] gap-4">
            <TextField
              label="Date and time"
              name="scheduledAt"
              type="datetime-local"
              defaultValue={interview ? toLocalInput(new Date(interview.scheduledAt)) : ''}
              error={errors.scheduledAt}
              hint={`In your time zone, ${timeZone.replaceAll('_', ' ')}`}
            />
            <TextField
              label="Minutes"
              name="durationMinutes"
              type="number"
              inputMode="numeric"
              min={5}
              max={600}
              step={5}
              defaultValue={interview?.durationMinutes ?? 60}
              error={errors.durationMinutes}
            />
          </div>
          <TextField
            label="Link or address"
            name="location"
            defaultValue={interview?.location ?? ''}
            error={errors.location}
            autoComplete="off"
          />
          <TextField
            label="Interviewers"
            name="interviewers"
            defaultValue={interview?.interviewers ?? ''}
            error={errors.interviewers}
            autoComplete="off"
          />
          <TextAreaField
            label="Notes"
            name="notes"
            rows={3}
            defaultValue={interview?.notes ?? ''}
            error={errors.notes}
          />
          {canAdvance && (
            <label className="flex items-start gap-2.5">
              <input
                type="checkbox"
                name="advanceStatus"
                defaultChecked
                className="mt-0.5 size-4 shrink-0 accent-accent"
              />
              Move the application to Interview if it is not there yet
            </label>
          )}
          <FormError>{formError}</FormError>
        </DialogBody>
        <DialogFooter>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={isSubmitting}>
            {interview ? 'Save changes' : 'Schedule'}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}

function ApplicationPicker({ error }: { error: string | undefined }) {
  const { data } = useQuery(
    applicationsQuery(
      new URLSearchParams({ status: 'WISHLIST,APPLIED,INTERVIEW,OFFER', pageSize: '100' }),
    ),
  );
  return (
    <SelectField
      label="Application"
      name="applicationId"
      error={error}
      options={[
        ['', data ? 'Choose an application' : 'Loading applications'],
        ...(data?.items ?? []).map((item): [string, string] => [
          item.id,
          `${item.title}, ${item.company.name}`,
        ]),
      ]}
    />
  );
}
