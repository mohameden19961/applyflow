import {
  createApplicationSchema,
  type ApplicationDetail,
  type ApplicationStatus,
} from '@applyflow/shared';
import { useQuery } from '@tanstack/react-query';
import { useId } from 'react';
import { api } from '../lib/api';
import { toNumber, useForm } from '../lib/form';
import { SALARY_PERIOD_LABEL, STATUS_LABEL, WORK_MODE_LABEL } from '../lib/labels';
import { companiesQuery, useWrite } from '../lib/queries';
import { Button } from './button';
import { Dialog, DialogBody, DialogFooter } from './dialog';
import { FormError, SelectField, TextAreaField, TextField, toOptions } from './field';
import { toast } from './toast';

const SOURCES = ['LinkedIn', 'Indeed', 'Company website', 'Referral', 'Recruiter', 'Job board'];

interface Props {
  /** The application to edit; leave out to create one. */
  application?: ApplicationDetail;
  defaultStatus?: ApplicationStatus;
  defaultCompany?: string;
  onClose: () => void;
  onSaved?: (application: ApplicationDetail) => void;
}

export function ApplicationDialog(props: Props) {
  const { application, defaultStatus = 'WISHLIST', defaultCompany, onClose, onSaved } = props;
  const listId = useId();
  const { data: companies } = useQuery(companiesQuery());

  const save = useWrite((body: unknown) =>
    application
      ? api<ApplicationDetail>(`/applications/${application.id}`, { method: 'PATCH', body })
      : api<ApplicationDetail>('/applications', { method: 'POST', body }),
  );
  const { errors, formError, isSubmitting, formProps } = useForm({
    schema: createApplicationSchema,
    prepare: (values) => ({
      ...values,
      salaryMin: toNumber(values.salaryMin),
      salaryMax: toNumber(values.salaryMax),
      appliedAt: values.appliedAt || null,
    }),
    submit: async (data) => {
      const saved = await save.mutateAsync(data);
      toast(application ? 'Changes saved' : 'Application added');
      onClose();
      onSaved?.(saved);
    },
  });

  return (
    <Dialog
      title={application ? 'Edit application' : 'New application'}
      size="lg"
      onClose={onClose}
    >
      <form {...formProps} className="flex min-h-0 flex-1 flex-col">
        <DialogBody>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Job title"
              name="title"
              defaultValue={application?.title}
              error={errors.title}
              autoComplete="off"
              // The dialog was opened to fill in this form, so starting here is expected.
              // eslint-disable-next-line jsx-a11y/no-autofocus
              autoFocus
            />
            <TextField
              label="Company"
              name="companyName"
              defaultValue={application?.company.name ?? defaultCompany}
              error={errors.companyName}
              autoComplete="off"
              list={`${listId}-companies`}
            />
            <SelectField
              label="Status"
              name="status"
              defaultValue={application?.status ?? defaultStatus}
              options={toOptions(STATUS_LABEL)}
              error={errors.status}
            />
            <TextField
              label="Applied on"
              name="appliedAt"
              type="date"
              defaultValue={application?.appliedAt ?? ''}
              error={errors.appliedAt}
              hint={application ? undefined : 'Left empty, today is used once you apply.'}
            />
            <SelectField
              label="Work mode"
              name="workMode"
              defaultValue={application?.workMode ?? 'REMOTE'}
              options={toOptions(WORK_MODE_LABEL)}
              error={errors.workMode}
            />
            <TextField
              label="Location"
              name="location"
              defaultValue={application?.location ?? ''}
              error={errors.location}
              autoComplete="off"
              placeholder="City or time zone"
            />
            <TextField
              label="Job link"
              name="jobUrl"
              type="url"
              defaultValue={application?.jobUrl ?? ''}
              error={errors.jobUrl}
              autoComplete="off"
              placeholder="https://"
            />
            <TextField
              label="Source"
              name="source"
              defaultValue={application?.source ?? ''}
              error={errors.source}
              autoComplete="off"
              placeholder="Where you found it"
              list={`${listId}-sources`}
            />
          </div>

          <fieldset>
            <legend className="sr-only">Salary</legend>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-[1fr_1fr_6rem_8rem]">
              <TextField
                label="Salary from"
                name="salaryMin"
                type="number"
                inputMode="numeric"
                min={0}
                defaultValue={application?.salaryMin ?? ''}
                error={errors.salaryMin}
              />
              <TextField
                label="Salary to"
                name="salaryMax"
                type="number"
                inputMode="numeric"
                min={0}
                defaultValue={application?.salaryMax ?? ''}
                error={errors.salaryMax}
              />
              <TextField
                label="Currency"
                name="salaryCurrency"
                maxLength={3}
                defaultValue={application?.salaryCurrency ?? 'USD'}
                error={errors.salaryCurrency}
                autoComplete="off"
                spellCheck={false}
              />
              <SelectField
                label="Pay period"
                name="salaryPeriod"
                defaultValue={application?.salaryPeriod ?? 'YEAR'}
                options={toOptions(SALARY_PERIOD_LABEL)}
                error={errors.salaryPeriod}
              />
            </div>
          </fieldset>

          <TextAreaField
            label="Job description"
            name="jobDescription"
            rows={6}
            defaultValue={application?.jobDescription ?? ''}
            error={errors.jobDescription}
            hint="Paste the posting here. Listings are often taken down before the interview."
          />
          <TextAreaField
            label="Notes"
            name="notes"
            rows={3}
            defaultValue={application?.notes ?? ''}
            error={errors.notes}
          />

          <datalist id={`${listId}-companies`}>
            {companies?.items.map((company) => (
              <option key={company.id} value={company.name} />
            ))}
          </datalist>
          <datalist id={`${listId}-sources`}>
            {SOURCES.map((source) => (
              <option key={source} value={source} />
            ))}
          </datalist>
          <FormError>{formError}</FormError>
        </DialogBody>
        <DialogFooter>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={isSubmitting}>
            {application ? 'Save changes' : 'Add application'}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
