import type { Company } from '@applyflow/shared';
import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Button } from '../components/button';
import { CompanyDialog } from '../components/company-dialog';
import { EmptyState, ErrorState, LoadingRows, Page, SearchInput } from '../components/page';
import { cx } from '../lib/cx';
import { plural } from '../lib/format';
import { companiesQuery } from '../lib/queries';

export function CompaniesPage() {
  const [params, setParams] = useSearchParams();
  const [isAdding, setIsAdding] = useState(false);
  const q = params.get('q')?.slice(0, 200) ?? '';
  const { data, isPlaceholderData, isError, error, refetch } = useQuery(companiesQuery(q));

  return (
    <Page
      title="Companies"
      actions={
        <Button variant="primary" onClick={() => setIsAdding(true)}>
          <Plus size={16} aria-hidden />
          New company
        </Button>
      }
    >
      <search className="mb-4 block">
        <SearchInput
          label="Search companies"
          defaultValue={q}
          onSearch={(value) => setParams(value ? { q: value } : {}, { replace: true })}
        />
      </search>

      {!data ? (
        isError ? (
          <ErrorState error={error} onRetry={() => void refetch()} />
        ) : (
          <LoadingRows />
        )
      ) : data.items.length === 0 ? (
        q ? (
          <EmptyState title="No matching companies">
            Nothing in your list is called “{q}”.
          </EmptyState>
        ) : (
          <EmptyState
            title="No companies yet"
            action={<Button onClick={() => setIsAdding(true)}>New company</Button>}
          >
            Companies are added on their own when you create an application. You can also add one to
            research before there is a job to apply for.
          </EmptyState>
        )
      ) : (
        <ul className={cx('border-t border-line', isPlaceholderData && 'opacity-60')}>
          {data.items.map((company) => (
            <Row key={company.id} company={company} />
          ))}
        </ul>
      )}

      {isAdding && <CompanyDialog onClose={() => setIsAdding(false)} />}
    </Page>
  );
}

const Row = ({ company }: { company: Company }) => (
  <li className="border-b border-line">
    <Link
      to={`/companies/${company.id}`}
      className="flex items-center gap-4 py-3 hover:bg-hover/60 sm:px-2"
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{company.name}</span>
        <span className="block truncate text-[13px] text-ink-2">
          {[company.industry, company.location].filter(Boolean).join(', ') || 'No details yet'}
        </span>
      </span>
      <span className="shrink-0 text-ink-2">{plural(company.applicationCount, 'application')}</span>
    </Link>
  </li>
);
