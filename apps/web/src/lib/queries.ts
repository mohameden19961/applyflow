import type {
  ApplicationDetail,
  ApplicationList,
  Company,
  CompanyDetail,
  DashboardStats,
  InterviewScope,
  InterviewWithApplication,
  User,
} from '@applyflow/shared';
import {
  keepPreviousData,
  QueryCache,
  QueryClient,
  queryOptions,
  type QueryKey,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import { api, ApiError } from './api';
import { localToday } from './format';

const isSignedOut = (error: unknown) =>
  error instanceof ApiError && error.code === 'UNAUTHENTICATED';

export const queryClient: QueryClient = new QueryClient({
  queryCache: new QueryCache({
    // The session ended elsewhere: showing the sign-in page is the only useful response.
    onError: (error) => {
      if (isSignedOut(error)) void endSession();
    },
  }),
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: (count, error) =>
        count < 2 && !(error instanceof ApiError && error.status >= 400 && error.status < 500),
    },
  },
});

/** The signed-in user, or `null`. */
export const sessionQuery = queryOptions({
  queryKey: ['session'],
  queryFn: async ({ signal, client }): Promise<User | null> => {
    const known = client.getQueryData<User | null>(['session']);
    const user = await fetchUser(signal);
    // Another tab may have signed out, or signed in as someone else.
    if (known && known.id !== user?.id) forgetUserData();
    return user;
  },
  staleTime: 5 * 60_000,
  refetchOnWindowFocus: 'always',
});

async function fetchUser(signal: AbortSignal) {
  try {
    return (await api<{ user: User }>('/auth/me', { signal })).user;
  } catch (error) {
    if (isSignedOut(error)) return null;
    throw error;
  }
}

const isUserData = (query: { queryKey: QueryKey }) => query.queryKey[0] !== 'session';

const forgetUserData = () => queryClient.removeQueries({ predicate: isUserData });

export const startSession = (user: User) => queryClient.setQueryData(sessionQuery.queryKey, user);

/** Shows the sign-in page, and leaves nothing behind for the next person on this tab. */
export async function endSession() {
  // A session check that is still under way must not sign the user back in.
  await queryClient.cancelQueries();
  queryClient.setQueryData(sessionQuery.queryKey, null);
  forgetUserData();
}

export const statsQuery = () => {
  const today = localToday();
  return queryOptions({
    queryKey: ['stats', today],
    queryFn: ({ signal }) => api<DashboardStats>(`/stats?today=${today}`, { signal }),
  });
};

export const applicationsQuery = (params: URLSearchParams) =>
  queryOptions({
    queryKey: ['applications', 'list', params.toString()],
    queryFn: ({ signal }) => api<ApplicationList>(`/applications?${params}`, { signal }),
    placeholderData: keepPreviousData,
  });

export const applicationQuery = (id: string) =>
  queryOptions({
    queryKey: ['applications', 'detail', id],
    queryFn: ({ signal }) => api<ApplicationDetail>(`/applications/${id}`, { signal }),
  });

export const interviewsQuery = (scope: InterviewScope) =>
  queryOptions({
    queryKey: ['interviews', scope],
    queryFn: ({ signal }) =>
      api<{ items: InterviewWithApplication[] }>(`/interviews?scope=${scope}`, { signal }),
  });

export const companiesQuery = (q = '') =>
  queryOptions({
    queryKey: ['companies', 'list', q],
    queryFn: ({ signal }) =>
      api<{ items: Company[] }>(`/companies?${new URLSearchParams({ q })}`, { signal }),
    placeholderData: keepPreviousData,
  });

export const companyQuery = (id: string) =>
  queryOptions({
    queryKey: ['companies', 'detail', id],
    queryFn: ({ signal }) => api<CompanyDetail>(`/companies/${id}`, { signal }),
  });

/**
 * A write to the API. One change can affect lists, counts, history and statistics at
 * once, so everything on screen except the session is refreshed afterwards.
 */
export function useWrite<TInput, TResult = void>(write: (input: TInput) => Promise<TResult>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: write,
    onError: (error) => {
      if (isSignedOut(error)) void endSession();
    },
    onSettled: () => {
      void client.invalidateQueries({ predicate: isUserData });
    },
  });
}
