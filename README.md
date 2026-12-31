# ApplyFlow

Track job applications, interviews and search performance in one place.

Work in progress. The architecture and database design are in place; the API and web app follow.

## Structure

| Path              | Purpose                                             |
| ----------------- | --------------------------------------------------- |
| `apps/web`        | React frontend                                      |
| `apps/api`        | Express backend, deployed as a Vercel Function      |
| `packages/shared` | Zod schemas and TypeScript types used by both sides |
| `prisma`          | Database schema and migrations                      |
