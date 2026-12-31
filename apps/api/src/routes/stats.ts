import { FOLLOW_UP_AFTER_DAYS, statsQuerySchema, type DashboardStats } from '@applyflow/shared';
import { Router } from 'express';
import { db } from '../db';
import { isUpcoming } from '../domain/interviews';
import {
  interviewInclude,
  summarySelect,
  toActivity,
  toInterviewWithApplication,
  toSummary,
} from '../domain/serialize';
import { countByWeek, firstWeekShown, summarizeFunnel } from '../domain/stats';
import { addDays, toCalendarDate, toDate } from '../lib/dates';
import { parseInput } from '../lib/validate';
import { currentUser } from '../middleware/authenticate';

export const stats = Router();

stats.get('/', async (req, res) => {
  const query = parseInput(statsQuerySchema, req.query);
  const today = toDate(query.today ?? toCalendarDate(new Date()));
  const userId = currentUser(req).id;

  const [groups, days, interviews, followUps, activity] = await Promise.all([
    db.application.groupBy({
      by: ['status', 'rejectedFrom', 'source'],
      where: { userId },
      _count: true,
    }),
    db.application.groupBy({
      by: ['appliedAt'],
      where: { userId, status: { not: 'WISHLIST' }, appliedAt: { gte: firstWeekShown(today) } },
      _count: true,
    }),
    db.interview.findMany({
      where: { application: { userId }, ...isUpcoming() },
      include: interviewInclude,
      orderBy: { scheduledAt: 'asc' },
      take: 5,
    }),
    db.application.findMany({
      where: {
        userId,
        status: 'APPLIED',
        updatedAt: { lt: addDays(new Date(), -FOLLOW_UP_AFTER_DAYS) },
      },
      select: summarySelect,
      orderBy: { updatedAt: 'asc' },
      take: 5,
    }),
    db.activity.findMany({
      where: { application: { userId } },
      include: {
        application: { select: { id: true, title: true, company: { select: { name: true } } } },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 8,
    }),
  ]);

  res.json({
    ...summarizeFunnel(groups.map(({ _count, ...group }) => ({ ...group, count: _count }))),
    weekly: countByWeek(
      days.flatMap((day) => (day.appliedAt ? [{ date: day.appliedAt, count: day._count }] : [])),
      today,
    ),
    upcomingInterviews: interviews.map(toInterviewWithApplication),
    followUps: followUps.map(toSummary),
    recentActivity: activity.map((row) => ({ ...toActivity(row), application: row.application })),
  } satisfies DashboardStats);
});
