import type { CompanyDetail } from '@applyflow/shared';
import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { ApplicationDialog } from '../components/application-dialog';
import { ApplicationTable } from '../components/application-table';
import { Button } from '../components/button';
import { CompanyDialog } from '../components/company-dialog';
import { ConfirmDialog } from '../components/dialog';
import { ErrorState, LoadingRows, Page, Section } from '../components/page';
import { toast } from '../components/toast';
import { api } from '../lib/api';
import { linkHost } from '../lib/format';
import { companyQuery, useWrite } from '../lib/queries';

export function CompanyPage() {
  const { id = '' } = useParams();
  const { data, isError, error, refetch } = useQuery(companyQuery(id));
  if (data) return <Detail company={data} />;
  return (
    <Page title="Company">
      {isError ? <ErrorState error={error} onRetry={() => void refetch()} /> : <LoadingRows />}
    </Page>
  );
}

function Detail({ company }: { company: CompanyDetail }) {
  const navigate = useNavigate();
  const [dialog, setDialog] = useState<'edit' | 'delete' | 'application' | null>(null);
  const close = () => setDialog(null);
  const remove = useWrite(() => api(`/companies/${company.id}`, { method: 'DELETE' }));
  const facts = [company.industry, company.location].filter(Boolean).join(', ');

  return (
    <Page
      title={company.name}
      heading={
        <div className="min-w-0">
          <h1 className="text-xl font-semibold">{company.name}</h1>
          {(facts || company.website) && (
            <p className="mt-0.5 flex flex-wrap gap-x-3 text-ink-2">
              {facts && <span className="min-w-0">{facts}</span>}
              {company.website && (
                <a
                  href={company.website}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex max-w-full items-center gap-1 font-medium text-accent hover:underline"
                >
                  <span className="min-w-0">{linkHost(company.website)}</span>
                  <ArrowUpRight size={14} aria-hidden className="shrink-0" />
                </a>
              )}
            </p>
          )}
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
      <div className="flex flex-col gap-10">
        {company.notes && (
          <Section title="Notes">
            <p className="max-w-prose leading-relaxed whitespace-pre-line">{company.notes}</p>
          </Section>
        )}
        <Section
          title="Applications"
          actions={
            <Button onClick={() => setDialog('application')}>
              <Plus size={15} aria-hidden />
              Add
            </Button>
          }
        >
          {company.applications.length > 0 ? (
            <ApplicationTable items={company.applications} />
          ) : (
            <p className="text-ink-2">You have not saved a job at {company.name} yet.</p>
          )}
        </Section>
      </div>

      {dialog === 'edit' && <CompanyDialog company={company} onClose={close} />}
      {dialog === 'application' && (
        <ApplicationDialog defaultCompany={company.name} onClose={close} />
      )}
      {dialog === 'delete' && (
        <ConfirmDialog
          title={`Delete ${company.name}?`}
          confirmLabel="Delete company"
          onClose={close}
          onConfirm={async () => {
            await remove.mutateAsync(undefined);
            toast('Company deleted');
            await navigate('/companies', { replace: true });
          }}
        >
          {company.applicationCount > 0
            ? 'A company can only be deleted once it has no applications left.'
            : 'Its details and notes are removed. This cannot be undone.'}
        </ConfirmDialog>
      )}
    </Page>
  );
}
