import { createCompanySchema, type Company } from '@applyflow/shared';
import { api } from '../lib/api';
import { useForm } from '../lib/form';
import { useWrite } from '../lib/queries';
import { Button } from './button';
import { Dialog, DialogBody, DialogFooter } from './dialog';
import { FormError, TextAreaField, TextField } from './field';
import { toast } from './toast';

interface Props {
  /** The company to edit; leave out to create one. */
  company?: Company;
  onClose: () => void;
}

export function CompanyDialog({ company, onClose }: Props) {
  const save = useWrite((body: unknown) =>
    company
      ? api(`/companies/${company.id}`, { method: 'PATCH', body })
      : api('/companies', { method: 'POST', body }),
  );
  const { errors, formError, isSubmitting, formProps } = useForm({
    schema: createCompanySchema,
    submit: async (data) => {
      await save.mutateAsync(data);
      toast(company ? 'Changes saved' : 'Company added');
      onClose();
    },
  });

  return (
    <Dialog title={company ? 'Edit company' : 'New company'} onClose={onClose}>
      <form {...formProps} className="flex min-h-0 flex-1 flex-col">
        <DialogBody>
          <TextField
            label="Name"
            name="name"
            defaultValue={company?.name}
            error={errors.name}
            autoComplete="off"
            // The dialog was opened to fill in this form, so starting here is expected.
            // eslint-disable-next-line jsx-a11y/no-autofocus
            autoFocus
          />
          <TextField
            label="Website"
            name="website"
            type="url"
            defaultValue={company?.website ?? ''}
            error={errors.website}
            autoComplete="off"
            placeholder="https://"
          />
          <TextField
            label="Industry"
            name="industry"
            defaultValue={company?.industry ?? ''}
            error={errors.industry}
            autoComplete="off"
          />
          <TextField
            label="Location"
            name="location"
            defaultValue={company?.location ?? ''}
            error={errors.location}
            autoComplete="off"
          />
          <TextAreaField
            label="Notes"
            name="notes"
            defaultValue={company?.notes ?? ''}
            error={errors.notes}
            hint="Contacts, culture, anything worth remembering."
          />
          <FormError>{formError}</FormError>
        </DialogBody>
        <DialogFooter>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={isSubmitting}>
            {company ? 'Save changes' : 'Add company'}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
