import {
  APPLICATION_STATUSES,
  WORK_MODES,
  type ApplicationSort,
  type ApplicationStatus,
} from '@applyflow/shared';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { useShell } from '../components/app-shell';
import { ApplicationTable } from '../components/application-table';
import { Button } from '../components/button';
import { Select, toOptions } from '../components/field';
import { EmptyState, ErrorState, LoadingRows, Page, SearchInput } from '../components/page';
import { StageArt } from '../components/stage-art';
import { StatusIcon } from '../components/status';
import { cx } from '../lib/cx';
import { STATUS_LABEL, WORK_MODE_LABEL } from '../lib/labels';
import { applicationsQuery } from '../lib/queries';

const SORTS: Record<string, { label: string; sort: ApplicationSort; order: 'asc' | 'desc' }> = {
  recent: { label: 'Last updated', sort: 'updatedAt', order: 'desc' },
  applied: { label: 'Applied most recently', sort: 'appliedAt', order: 'desc' },
  oldest: { label: 'Applied longest ago', sort: 'appliedAt', order: 'asc' },
  company: { label: 'Company, A to Z', sort: 'company', order: 'asc' },
  title: { label: 'Job title, A to Z', sort: 'title', order: 'asc' },
};

/** Reads the filters from the address bar, ignoring anything it does not recognize. */
function readFilters(params: URLSearchParams) {
  const find = <T extends string>(allowed: readonly T[], name: string) =>
    allowed.find((value) => value === params.get(name));
  const sortKey = params.get('sort') ?? '';
  return {
    q: params.get('q')?.slice(0, 200) ?? '',
    status: find(APPLICATION_STATUSES, 'status'),
    workMode: find(WORK_MODES, 'mode'),
    sort: sortKey in SORTS ? sortKey : 'recent',
    page: Math.max(1, Math.min(10_000, Number.parseInt(params.get('page') ?? '1', 10) || 1)),
  };
}

function toApiParams({ q, status, workMode, sort, page }: ReturnType<typeof readFilters>) {
  const api = new URLSearchParams({
    sort: SORTS[sort]?.sort ?? 'updatedAt',
    order: SORTS[sort]?.order ?? 'desc',
    page: String(page),
  });
  if (q) api.set('q', q);
  if (status) api.set('status', status);
  if (workMode) api.set('workMode', workMode);
  return api;
}

export function ApplicationsPage() {
  const { openNewApplication } = useShell();
  // Filters live in the URL, so they survive a reload and the Back button.
  const [params, setParams] = useSearchParams();
  const filters = readFilters(params);
  const { data, isPlaceholderData, isError, error, refetch } = useQuery(
    applicationsQuery(toApiParams(filters)),
  );
  // Remounts the search box when the filters are cleared from outside it.
  const [searchKey, setSearchKey] = useState(0);

  function setFilter(name: string, value: string) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value) next.set(name, value);
        else next.delete(name);
        if (name !== 'page') next.delete('page');
        return next;
      },
      { replace: name === 'q' },
    );
  }

  const isFiltered = Boolean(filters.q || filters.status || filters.workMode);
  const all = data ? Object.values(data.statusCounts).reduce((sum, count) => sum + count, 0) : 0;
  const lastPage = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <Page title="Applications">
      <search className="mb-4 flex flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          <SearchInput
            key={searchKey}
            label="Search applications"
            defaultValue={filters.q}
            onSearch={(value) => setFilter('q', value)}
          />
          <Select
            aria-label="Work mode"
            value={filters.workMode ?? ''}
            onChange={(event) => setFilter('mode', event.target.value)}
            className="max-sm:flex-1"
            options={[['', 'Any work mode'], ...toOptions(WORK_MODE_LABEL)]}
          />
          <Select
            aria-label="Sort by"
            value={filters.sort}
            onChange={(event) => setFilter('sort', event.target.value)}
            className="max-sm:flex-1"
            options={Object.entries(SORTS).map(([key, { label }]) => [key, label])}
          />
        </div>
        <div
          role="group"
          aria-label="Filter by status"
          className="-mx-4 flex gap-1 overflow-x-auto px-4 py-1 sm:mx-0 sm:px-0"
        >
          {[undefined, ...APPLICATION_STATUSES].map((status) => (
            <StatusFilter
              key={status ?? 'all'}
              status={status}
              count={data && (status ? data.statusCounts[status] : all)}
              isActive={filters.status === status}
              onClick={() => setFilter('status', status ?? '')}
            />
          ))}
        </div>
      </search>

      <p role="status" className="sr-only">
        {data && !isPlaceholderData && `${data.total} applications found`}
      </p>

      {!data ? (
        isError ? (
          <ErrorState error={error} onRetry={() => void refetch()} />
        ) : (
          <LoadingRows />
        )
      ) : data.total === 0 ? (
        isFiltered ? (
          <EmptyState
            title="No matching applications"
            action={
              <Button
                onClick={() => {
                  setParams({});
                  setSearchKey((key) => key + 1);
                }}
              >
                Clear filters
              </Button>
            }
          >
            Search covers job titles, companies, locations, sources, descriptions and notes.
          </EmptyState>
        ) : (
          <EmptyState
            art={<StageArt />}
            title="No applications yet"
            action={
              <Button variant="primary" onClick={openNewApplication}>
                <Plus size={16} aria-hidden />
                New application
              </Button>
            }
          >
            Start with a job you found today. You only need its title and the company.
          </EmptyState>
        )
      ) : (
        <div className={cx('transition-opacity', isPlaceholderData && 'opacity-60')}>
          <ApplicationTable items={data.items} />
          {lastPage > 1 && (
            <nav aria-label="Pages" className="mt-4 flex items-center justify-between gap-4">
              <p className="text-[13px] text-ink-3">
                Page {filters.page} of {lastPage}
              </p>
              <div className="flex gap-2">
                <Button
                  disabled={filters.page <= 1}
                  onClick={() => setFilter('page', String(filters.page - 1))}
                >
                  <ChevronLeft size={16} aria-hidden />
                  Previous
                </Button>
                <Button
                  disabled={filters.page >= lastPage}
                  onClick={() => setFilter('page', String(filters.page + 1))}
                >
                  Next
                  <ChevronRight size={16} aria-hidden />
                </Button>
              </div>
            </nav>
          )}
        </div>
      )}
    </Page>
  );
}

interface StatusFilterProps {
  status: ApplicationStatus | undefined;
  count: number | undefined;
  isActive: boolean;
  onClick: () => void;
}

const StatusFilter = ({ status, count, isActive, onClick }: StatusFilterProps) => (
  <button
    type="button"
    aria-pressed={isActive}
    onClick={onClick}
    className={cx(
      'flex h-8 shrink-0 items-center gap-2 rounded-lg px-3 font-medium transition-colors pointer-coarse:h-11',
      isActive ? 'bg-ink/8 text-ink' : 'text-ink-2 hover:bg-hover hover:text-ink',
    )}
  >
    {status && <StatusIcon status={status} size={14} />}
    {status ? STATUS_LABEL[status] : 'All'}
    <span className="min-w-2 text-[13px] text-ink-3">{count}</span>
  </button>
);
