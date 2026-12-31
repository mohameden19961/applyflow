import 'dotenv/config';
import { hash } from '@node-rs/argon2';
import { PrismaPg } from '@prisma/adapter-pg';
import { normalizeCompanyName, registerSchema, type ApplicationStatus } from '@applyflow/shared';
import { PrismaClient, type Prisma } from '../apps/api/src/generated/prisma/client';

// Fills one new account with sample data, for trying out the app or taking screenshots.
// Usage: SEED_EMAIL=demo@example.com SEED_PASSWORD=... npm run db:seed

const { DATABASE_URL, SEED_EMAIL, SEED_PASSWORD } = process.env;
const account = registerSchema.safeParse({
  name: 'Sam Rivera',
  email: SEED_EMAIL,
  password: SEED_PASSWORD,
});
if (!DATABASE_URL || !account.success) {
  console.error('Set DATABASE_URL, SEED_EMAIL and SEED_PASSWORD (at least 10 characters).');
  process.exit(1);
}

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: DATABASE_URL }) });

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const now = Date.now();
const daysAgo = (days: number) => new Date(now - days * DAY);
const dateOnly = (date: Date) => new Date(`${date.toISOString().slice(0, 10)}T00:00:00Z`);

const DESCRIPTION = `We are looking for an engineer who enjoys turning rough ideas into dependable software.

What you will do
- Build and maintain features used by thousands of customers every day
- Work closely with design and support to understand real problems
- Review code, write tests and improve how we ship

What we are looking for
- Several years of experience with TypeScript and a modern frontend framework
- Comfort working across the stack, including SQL
- Clear written communication, as the team works across time zones`;

interface Sample {
  title: string;
  company: string;
  source: string | null;
  /** Each stage it went through, with how many days ago it got there. */
  path: [ApplicationStatus, number][];
  location?: string;
  workMode?: 'REMOTE' | 'HYBRID' | 'ONSITE';
  salary?: [number, number];
  currency?: string;
}

const samples: Sample[] = [
  {
    title: 'Senior Frontend Engineer',
    company: 'Northwind Labs',
    source: 'Referral',
    path: [
      ['APPLIED', 24],
      ['INTERVIEW', 15],
      ['OFFER', 1],
    ],
    location: 'Lisbon',
    salary: [78_000, 92_000],
    currency: 'EUR',
  },
  {
    title: 'Full-Stack Developer',
    company: 'Harbor Health',
    source: 'Referral',
    path: [
      ['APPLIED', 17],
      ['INTERVIEW', 6],
    ],
    location: 'UTC to UTC+3',
    salary: [70_000, 85_000],
    currency: 'EUR',
  },
  {
    title: 'Product Engineer',
    company: 'Lumen Maps',
    source: 'Company website',
    path: [
      ['WISHLIST', 14],
      ['APPLIED', 11],
      ['INTERVIEW', 3],
    ],
    workMode: 'HYBRID',
    location: 'Berlin',
    salary: [82_000, 98_000],
    currency: 'EUR',
  },
  {
    title: 'Backend Engineer, Payments',
    company: 'Tidepool',
    source: 'LinkedIn',
    path: [
      ['APPLIED', 31],
      ['INTERVIEW', 22],
      ['REJECTED', 12],
    ],
    salary: [95_000, 120_000],
  },
  {
    title: 'Software Engineer, Platform',
    company: 'Cobalt Freight',
    source: 'LinkedIn',
    path: [['APPLIED', 20]],
    location: 'Rotterdam',
    workMode: 'HYBRID',
  },
  {
    title: 'React Developer',
    company: 'Papertrail Studio',
    source: 'LinkedIn',
    path: [['APPLIED', 18]],
    salary: [45, 60],
  },
  {
    title: 'TypeScript Engineer',
    company: 'Quillwork',
    source: 'LinkedIn',
    path: [['APPLIED', 4]],
    location: 'Anywhere',
  },
  {
    title: 'Frontend Engineer',
    company: 'Verdant Energy',
    source: 'Company website',
    path: [['APPLIED', 3]],
    location: 'Copenhagen',
    salary: [68_000, 80_000],
    currency: 'EUR',
  },
  {
    title: 'Web Engineer, Design Systems',
    company: 'Atlas & Pine',
    source: 'Company website',
    path: [
      ['WISHLIST', 9],
      ['APPLIED', 2],
    ],
    salary: [105_000, 130_000],
  },
  {
    title: 'Software Engineer',
    company: 'Kestrel Robotics',
    source: 'Indeed',
    path: [
      ['APPLIED', 45],
      ['REJECTED', 37],
    ],
    workMode: 'ONSITE',
    location: 'Munich',
  },
  {
    title: 'Junior Backend Developer',
    company: 'Brightside Schools',
    source: 'Indeed',
    path: [
      ['APPLIED', 52],
      ['REJECTED', 44],
    ],
  },
  {
    title: 'Node.js Developer',
    company: 'Ferrous Data',
    source: 'Indeed',
    path: [
      ['APPLIED', 60],
      ['REJECTED', 51],
    ],
  },
  {
    title: 'Full-Stack Engineer',
    company: 'Marigold',
    source: 'LinkedIn',
    path: [
      ['APPLIED', 66],
      ['REJECTED', 58],
    ],
  },
  {
    title: 'Frontend Developer',
    company: 'Saltmarsh Media',
    source: null,
    path: [
      ['APPLIED', 38],
      ['REJECTED', 29],
    ],
  },
  {
    title: 'Staff Engineer, Web',
    company: 'Northwind Labs',
    source: 'Referral',
    path: [['WISHLIST', 5]],
    location: 'Lisbon',
  },
  {
    title: 'Developer Advocate',
    company: 'Openfield',
    source: 'Company website',
    path: [['WISHLIST', 2]],
    salary: [90_000, 110_000],
  },
  {
    title: 'Software Engineer, Growth',
    company: 'Tandem Travel',
    source: 'LinkedIn',
    path: [['WISHLIST', 1]],
    location: 'Barcelona',
    workMode: 'HYBRID',
  },
];

const DETAILS: Record<string, Prisma.CompanyUpdateInput> = {
  'Northwind Labs': {
    industry: 'Developer tools',
    location: 'Lisbon',
    website: 'https://northwind.example.com',
    notes:
      'Small team, fully remote with two meetups a year.\nInês (engineering manager) replies fastest by email.',
  },
  'Harbor Health': { industry: 'Healthcare', location: 'Remote' },
  'Lumen Maps': { industry: 'Mapping', location: 'Berlin' },
  Tidepool: { industry: 'Payments', location: 'New York' },
  'Verdant Energy': { industry: 'Energy', location: 'Copenhagen' },
};

async function main({ name, email, password }: { name: string; email: string; password: string }) {
  if (await db.user.findUnique({ where: { email } })) {
    throw new Error(`${email} already has an account. Seeding only ever fills a new one.`);
  }
  const user = await db.user.create({ data: { name, email, passwordHash: await hash(password) } });

  const applicationIds = new Map<string, string>();
  for (const sample of samples) {
    const normalizedName = normalizeCompanyName(sample.company);
    const company = await db.company.upsert({
      where: { userId_normalizedName: { userId: user.id, normalizedName } },
      create: { userId: user.id, name: sample.company, normalizedName },
      update: {},
    });

    const [first] = sample.path;
    const last = sample.path.at(-1);
    const applied = sample.path.find(([status]) => status === 'APPLIED');
    if (!first || !last) continue;
    const application = await db.application.create({
      data: {
        userId: user.id,
        companyId: company.id,
        title: sample.title,
        status: last[0],
        rejectedFrom: last[0] === 'REJECTED' ? (sample.path.at(-2)?.[0] ?? null) : null,
        source: sample.source,
        workMode: sample.workMode ?? 'REMOTE',
        location: sample.location ?? null,
        salaryMin: sample.salary?.[0] ?? null,
        salaryMax: sample.salary?.[1] ?? null,
        salaryCurrency: sample.currency ?? 'USD',
        salaryPeriod: sample.salary && sample.salary[1] < 1000 ? 'HOUR' : 'YEAR',
        jobDescription: DESCRIPTION,
        appliedAt: applied ? dateOnly(daysAgo(applied[1])) : null,
        createdAt: daysAgo(first[1]),
        activities: {
          create: sample.path.map(([status, days], index) => ({
            type: index === 0 ? ('CREATED' as const) : ('STATUS_CHANGED' as const),
            fromStatus: sample.path[index - 1]?.[0] ?? null,
            toStatus: status,
            createdAt: daysAgo(days),
          })),
        },
      },
    });
    applicationIds.set(sample.title, application.id);
    // Prisma manages updatedAt itself, so back-dating it takes SQL.
    await db.$executeRaw`
      UPDATE applications SET updated_at = ${daysAgo(last[1])} WHERE id = ${application.id}::uuid
    `;
  }

  for (const [companyName, data] of Object.entries(DETAILS)) {
    await db.company.updateMany({ where: { userId: user.id, name: companyName }, data });
  }

  const at = (days: number, hour: number) => {
    const date = new Date(now + days * DAY);
    date.setHours(hour, 0, 0, 0);
    return date;
  };
  const interviews: [
    title: string,
    data: Omit<Prisma.InterviewUncheckedCreateInput, 'applicationId'>,
  ][] = [
    [
      'Full-Stack Developer',
      {
        type: 'TECHNICAL',
        scheduledAt: at(1, 10),
        durationMinutes: 90,
        location: 'https://meet.example.com/harbor-health',
        interviewers: 'Priya and Tom',
        notes: 'Pair programming. Have the editor and a sample project ready.',
      },
    ],
    [
      'Product Engineer',
      {
        type: 'SCREENING',
        scheduledAt: at(3, 15),
        durationMinutes: 30,
        location: 'https://meet.example.com/lumen',
        interviewers: 'Jonas',
      },
    ],
    [
      'Full-Stack Developer',
      { type: 'FINAL', scheduledAt: at(8, 14), durationMinutes: 60, interviewers: 'Dr. Osei' },
    ],
    [
      'Full-Stack Developer',
      {
        type: 'SCREENING',
        scheduledAt: at(-5, 11),
        durationMinutes: 30,
        status: 'COMPLETED',
        interviewers: 'Priya',
        notes: 'Good conversation about their patient portal.',
      },
    ],
    [
      'Senior Frontend Engineer',
      {
        type: 'TECHNICAL',
        scheduledAt: at(-10, 13),
        durationMinutes: 60,
        status: 'COMPLETED',
        interviewers: 'Inês',
      },
    ],
    [
      'Backend Engineer, Payments',
      { type: 'BEHAVIORAL', scheduledAt: at(-16, 16), durationMinutes: 45, status: 'COMPLETED' },
    ],
  ];
  for (const [title, data] of interviews) {
    const applicationId = applicationIds.get(title);
    if (applicationId) await db.interview.create({ data: { ...data, applicationId } });
  }

  const noteOn = applicationIds.get('Senior Frontend Engineer');
  if (noteOn) {
    await db.activity.create({
      data: {
        applicationId: noteOn,
        type: 'NOTE',
        note: 'Offer call with Inês. They would like an answer by the end of next week.',
        createdAt: new Date(now - 5 * HOUR),
      },
    });
  }
  console.log(`Created ${email} with ${samples.length} applications.`);
}

try {
  await main(account.data);
} finally {
  await db.$disconnect();
}
