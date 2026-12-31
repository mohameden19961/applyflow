import { loginSchema, PASSWORD_MIN_LENGTH, registerSchema, type User } from '@applyflow/shared';
import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router';
import { Button } from '../components/button';
import { FormError, TextField } from '../components/field';
import { Logo } from '../components/logo';
import { StageArt } from '../components/stage-art';
import { api } from '../lib/api';
import { useForm } from '../lib/form';
import { safeNext } from '../lib/navigation';
import { queryClient, sessionQuery } from '../lib/queries';

const startSession = ({ user }: { user: User }) =>
  queryClient.setQueryData(sessionQuery.queryKey, user);

/** Sends people who are already signed in, or just became so, on their way. */
function SignInLayout({ title, children }: { title: string; children: ReactNode }) {
  const { data: user, isPending } = useQuery(sessionQuery);
  const [params] = useSearchParams();
  if (isPending) return null;
  if (user) return <Navigate to={safeNext(params.get('next'))} replace />;

  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <title>{`${title} · ApplyFlow`}</title>
      <main className="flex flex-col px-6 py-6 sm:px-10">
        <Logo />
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
          <h1 className="mb-6 text-2xl font-semibold">{title}</h1>
          {children}
        </div>
      </main>
      <aside className="m-2 hidden flex-col items-start justify-center rounded-xl border border-line bg-surface px-14 lg:flex">
        <StageArt />
        <p className="mt-8 max-w-md text-2xl leading-snug font-semibold text-balance">
          Every application, interview and follow-up in one place.
        </p>
        <p className="mt-3 max-w-md leading-relaxed text-pretty text-ink-2">
          Keep the job description after the posting is gone, see what is waiting for a reply, and
          learn which sources actually lead to interviews.
        </p>
      </aside>
    </div>
  );
}

/** Keeps the destination when switching between signing in and signing up. */
const useQueryString = () => {
  const [params] = useSearchParams();
  return params.size > 0 ? `?${params}` : '';
};

const linkClass = 'font-medium text-ink underline underline-offset-3';

export function LoginPage() {
  const query = useQueryString();
  const { errors, formError, isSubmitting, formProps } = useForm({
    schema: loginSchema,
    submit: async (body) =>
      startSession(await api<{ user: User }>('/auth/login', { method: 'POST', body })),
  });
  return (
    <SignInLayout title="Sign in">
      <form {...formProps} className="flex flex-col gap-4">
        <FormError>{formError}</FormError>
        <TextField
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          error={errors.email}
        />
        <TextField
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          error={errors.password}
        />
        <Button type="submit" variant="primary" disabled={isSubmitting} className="mt-2">
          Sign in
        </Button>
      </form>
      <p className="mt-6 text-ink-2">
        New to ApplyFlow?{' '}
        <Link to={`/register${query}`} className={linkClass}>
          Create an account
        </Link>
      </p>
    </SignInLayout>
  );
}

export function RegisterPage() {
  const query = useQueryString();
  const { errors, formError, isSubmitting, formProps } = useForm({
    schema: registerSchema,
    submit: async (body) =>
      startSession(await api<{ user: User }>('/auth/register', { method: 'POST', body })),
  });
  return (
    <SignInLayout title="Create your account">
      <form {...formProps} className="flex flex-col gap-4">
        <FormError>{formError}</FormError>
        <TextField label="Name" name="name" autoComplete="name" error={errors.name} />
        <TextField
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          error={errors.email}
        />
        <TextField
          label="Password"
          name="password"
          type="password"
          autoComplete="new-password"
          hint={`At least ${PASSWORD_MIN_LENGTH} characters. A few random words work well.`}
          error={errors.password}
        />
        <Button type="submit" variant="primary" disabled={isSubmitting} className="mt-2">
          Create account
        </Button>
      </form>
      <p className="mt-6 text-ink-2">
        Already have an account?{' '}
        <Link to={`/login${query}`} className={linkClass}>
          Sign in
        </Link>
      </p>
    </SignInLayout>
  );
}
