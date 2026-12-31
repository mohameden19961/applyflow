import type { ApplicationSummary } from '@applyflow/shared';
import { Link } from 'react-router';
import { cx } from '../lib/cx';
import { formatCalendarDate, formatRelative, formatSalary } from '../lib/format';
import { WORK_MODE_LABEL } from '../lib/labels';
import { StatusBadge, StatusSelect } from './status';

const place = ({ workMode, location }: ApplicationSummary) =>
  [WORK_MODE_LABEL[workMode], location].filter(Boolean).join(', ');

/** A table on wide screens and a two-line list on narrow ones. */
export function ApplicationTable({ items }: { items: ApplicationSummary[] }) {
  return (
    <>
      <table className="hidden w-full table-fixed border-collapse md:table">
        <thead>
          <tr className="border-b border-line text-left text-[13px] text-ink-3">
            <Heading className="w-[34%]">Role</Heading>
            <Heading className="w-36">Status</Heading>
            <Heading>Where</Heading>
            <Heading className="hidden xl:table-cell">Salary</Heading>
            <Heading className="w-24">Applied</Heading>
            <Heading className="w-28">Updated</Heading>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.id} className="relative border-b border-line hover:bg-hover/60">
              <td className="py-2.5 pr-4 pl-2">
                <Link
                  to={`/applications/${item.id}`}
                  className="block truncate font-medium after:absolute after:inset-0"
                >
                  {item.title}
                </Link>
                <span className="block truncate text-[13px] text-ink-2">{item.company.name}</span>
              </td>
              <td className="pr-4">
                <span className="relative z-1">
                  <StatusSelect application={item} />
                </span>
              </td>
              <td className="truncate pr-4 text-ink-2">{place(item)}</td>
              <td className="hidden truncate pr-4 text-ink-2 xl:table-cell">
                {formatSalary(item, { compact: true }) ?? <Missing />}
              </td>
              <td className="pr-4 whitespace-nowrap text-ink-2">
                {item.appliedAt ? formatCalendarDate(item.appliedAt) : <Missing />}
              </td>
              <td className="pr-2 whitespace-nowrap text-ink-3">
                {formatRelative(item.updatedAt)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <ul className="md:hidden">
        {items.map((item) => (
          <li key={item.id} className="border-b border-line">
            <Link to={`/applications/${item.id}`} className="block py-3">
              <span className="flex items-baseline justify-between gap-3">
                <span className="truncate font-medium">{item.title}</span>
                <span className="shrink-0 text-[13px] text-ink-3">
                  {item.appliedAt
                    ? `Applied ${formatCalendarDate(item.appliedAt)}`
                    : formatRelative(item.updatedAt)}
                </span>
              </span>
              <span className="mt-1 flex items-center justify-between gap-3 text-ink-2">
                <span className="truncate">{item.company.name}</span>
                <span className="text-[13px]">
                  <StatusBadge status={item.status} />
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

const Heading = ({ className, children }: { className?: string; children: string }) => (
  <th scope="col" className={cx('py-2 pr-4 font-medium first:pl-2', className)}>
    {children}
  </th>
);

const Missing = () => (
  <span className="text-ink-3">
    <span aria-hidden>–</span>
    <span className="sr-only">Not set</span>
  </span>
);
