import type { DashboardStats } from '@applyflow/shared';
import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { Link } from 'react-router';
import { ActivityIcon, describeActivity } from '../components/activity';
import { useShell } from '../components/app-shell';
import { Button, ButtonLink } from '../components/button';
import { EmptyState, ErrorState, LoadingRows, Page, Section } from '../components/page';
import { StageArt } from '../components/stage-art';
import { formatDate, formatRelative, formatTime, nearbyDay } from '../lib/format';
import { INTERVIEW_TYPE_LABEL } from '../lib/labels';
import { statsQuery } from '../lib/queries';
import { Conversion, Sources } from './overview/conversion';
import { Pipeline } from './overview/pipeline';
import { WeeklyChart } from './overview/weekly-chart';

export function OverviewPage() {
  const { openNewApplication } = useShell();
  const stats = useQuery(statsQuery());

  return (
    <Page title="Overview">
      {stats.data ? (
        stats.data.total === 0 ? (
          <EmptyState
            art={<StageArt />}
            title="Add the first job you have your eye on"
            action={
              <Button variant="primary" onClick={openNewApplication}>
                <Plus size={16} aria-hidden />
                New application
              </Button>
            }
          >
            Save it to your wishlist or log one you already sent. Your pipeline, weekly pace and
            interview rate appear here as you go.
          </EmptyState>
        ) : (
          <Dashboard stats={stats.data} />
        )
      ) : stats.isError ? (
        <ErrorState error={stats.error} onRetry={() => void stats.refetch()} />
      ) : (
        <LoadingRows rows={8} />
      )}
    </Page>
  );
}

function Dashboard({ stats }: { stats: DashboardStats }) {
  return (
    <div className="flex flex-col gap-10">
      <Pipeline byStatus={stats.byStatus} total={stats.total} />
      <div className="grid grid-cols-1 gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <WeeklyChart weekly={stats.weekly} />
        <UpNext stats={stats} />
      </div>
      {stats.submitted > 0 && (
        <div className="grid grid-cols-1 gap-x-12 gap-y-10 lg:grid-cols-2">
          <Conversion stats={stats} />
          <Sources sources={stats.sources} />
        </div>
      )}
      <Section title="Recent activity">
        <ul className="divide-y divide-line border-y border-line">
          {stats.recentActivity.map((activity) => (
            <ActivityRow key={activity.id} activity={activity} />
          ))}
        </ul>
      </Section>
    </div>
  );
}

const ActivityRow = ({ activity }: { activity: DashboardStats['recentActivity'][number] }) => (
  <li>
    <Link
      to={`/applications/${activity.application.id}`}
      className="flex gap-3 py-2.5 hover:bg-hover/60 sm:px-2"
    >
      <span className="flex h-5 w-4 shrink-0 items-center justify-center">
        <ActivityIcon activity={activity} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-x-4 sm:flex-row">
        <span className="min-w-0 sm:flex-1 sm:truncate">
          {activity.note ? `Note: ${activity.note}` : describeActivity(activity)}
        </span>
        <span className="min-w-0 truncate text-ink-2 sm:flex-1">
          {activity.application.title} at {activity.application.company.name}
        </span>
      </span>
      <time dateTime={activity.createdAt} className="w-24 shrink-0 text-right text-ink-3">
        {formatRelative(activity.createdAt)}
      </time>
    </Link>
  </li>
);

/** What needs attention: scheduled interviews first, then applications gone quiet. */
function UpNext({ stats: { upcomingInterviews, followUps } }: { stats: DashboardStats }) {
  return (
    <div className="flex flex-col gap-8">
      <Section
        title="Upcoming interviews"
        actions={
          <ButtonLink to="/interviews" variant="ghost" className="-mr-3 h-8">
            All interviews
          </ButtonLink>
        }
      >
        {upcomingInterviews.length === 0 ? (
          <p className="text-ink-2">Nothing scheduled.</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {upcomingInterviews.map((interview) => (
              <li key={interview.id}>
                <Link
                  to={`/applications/${interview.application.id}`}
                  className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-hover"
                >
                  <span className="w-20 shrink-0 text-[13px]">
                    <span className="block font-medium">
                      {nearbyDay(interview.scheduledAt) ??
                        formatDate(new Date(interview.scheduledAt))}
                    </span>
                    <span className="text-ink-3">{formatTime(interview.scheduledAt)}</span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">
                      {interview.application.company.name}
                    </span>
                    <span className="block truncate text-[13px] text-ink-2">
                      {INTERVIEW_TYPE_LABEL[interview.type]}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Section>

      {followUps.length > 0 && (
        <Section title="Time to follow up" description="No change for two weeks or more">
          <ul className="flex flex-col gap-1">
            {followUps.map((item) => (
              <li key={item.id}>
                <Link
                  to={`/applications/${item.id}`}
                  className="-mx-2 block rounded-lg px-2 py-2 hover:bg-hover"
                >
                  <span className="block truncate font-medium">{item.company.name}</span>
                  <span className="block truncate text-[13px] text-ink-2">
                    {item.title}, quiet since {formatDate(new Date(item.updatedAt))}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  );
}
