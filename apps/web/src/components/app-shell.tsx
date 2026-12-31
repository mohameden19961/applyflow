import type { User } from '@applyflow/shared';
import { useQuery } from '@tanstack/react-query';
import {
  Building2,
  CalendarDays,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Plus,
  Settings,
  type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';
import {
  Navigate,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
  useOutletContext,
} from 'react-router';
import { api } from '../lib/api';
import { cx } from '../lib/cx';
import { queryClient, sessionQuery } from '../lib/queries';
import { ApplicationDialog } from './application-dialog';
import { Button, IconButton } from './button';
import { Logo } from './logo';
import { ErrorState } from './page';
import { toast } from './toast';

interface NavItem {
  to: string;
  label: string;
  Icon: LucideIcon;
}

const NAV: NavItem[] = [
  { to: '/', label: 'Overview', Icon: LayoutDashboard },
  { to: '/applications', label: 'Applications', Icon: ListChecks },
  { to: '/interviews', label: 'Interviews', Icon: CalendarDays },
  { to: '/companies', label: 'Companies', Icon: Building2 },
];
const SETTINGS: NavItem = { to: '/settings', label: 'Settings', Icon: Settings };

interface ShellContext {
  user: User;
  openNewApplication: () => void;
}
export const useShell = () => useOutletContext<ShellContext>();

/** Forgets everything about the user, so nothing is left for the next one. */
export function clearSession() {
  queryClient.clear();
  queryClient.setQueryData(sessionQuery.queryKey, null);
}

/** The frame around every page that needs an account. */
export function AppShell() {
  const session = useQuery(sessionQuery);
  const location = useLocation();
  const navigate = useNavigate();
  const [isAdding, setIsAdding] = useState(false);
  const user = session.data;

  if (session.isPending) return null;
  if (session.isError && !user) {
    return (
      <main className="mx-auto max-w-lg p-6 pt-24">
        <ErrorState error={session.error} onRetry={() => void session.refetch()} />
      </main>
    );
  }
  if (!user) {
    const next = location.pathname + location.search;
    return (
      <Navigate to={next === '/' ? '/login' : `/login?next=${encodeURIComponent(next)}`} replace />
    );
  }

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[15rem_minmax(0,1fr)]">
      <a
        href="#main"
        className="fixed top-2 left-2 z-50 -translate-y-20 rounded-lg bg-ink px-4 py-2 font-medium text-surface focus:translate-y-0"
      >
        Skip to content
      </a>

      <aside className="sticky top-0 hidden h-dvh flex-col gap-6 p-4 md:flex">
        <div className="px-2 pt-1">
          <Logo />
        </div>
        <Button variant="primary" onClick={() => setIsAdding(true)}>
          <Plus size={16} aria-hidden />
          New application
        </Button>
        <nav aria-label="Main" className="flex flex-1 flex-col gap-0.5">
          {NAV.map((item) => (
            <SideLink key={item.to} {...item} />
          ))}
        </nav>
        <div>
          <SideLink {...SETTINGS} />
          <div className="mt-3 flex items-center gap-2 border-t border-line pt-3 pl-2.5">
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{user.name}</p>
              <p className="truncate text-[13px] text-ink-3">{user.email}</p>
            </div>
            <SignOutButton />
          </div>
        </div>
      </aside>

      <header className="flex h-14 items-center justify-between px-4 md:hidden">
        <Logo />
        <IconButton label="New application" onClick={() => setIsAdding(true)}>
          <Plus size={20} aria-hidden />
        </IconButton>
      </header>

      <main
        id="main"
        tabIndex={-1}
        className="min-h-[calc(100dvh-3.5rem)] border-line bg-surface pb-24 outline-none max-md:border-t md:my-2 md:mr-2 md:min-h-[calc(100dvh-1rem)] md:rounded-xl md:border md:pb-8"
      >
        <Outlet
          context={{ user, openNewApplication: () => setIsAdding(true) } satisfies ShellContext}
        />
      </main>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {[...NAV, SETTINGS].map(({ to, label, Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              cx(
                'flex h-15 flex-col items-center justify-center gap-1 text-[11px] font-medium outline-offset-[-3px]',
                isActive ? 'text-ink' : 'text-ink-3',
              )
            }
          >
            <Icon size={20} aria-hidden />
            {label}
          </NavLink>
        ))}
      </nav>

      {isAdding && (
        <ApplicationDialog
          onClose={() => setIsAdding(false)}
          onSaved={(application) => void navigate(`/applications/${application.id}`)}
        />
      )}
    </div>
  );
}

const SideLink = ({ to, label, Icon }: NavItem) => (
  <NavLink
    to={to}
    end={to === '/'}
    className={({ isActive }) =>
      cx(
        'flex h-9 items-center gap-2.5 rounded-lg px-2.5 font-medium transition-colors',
        isActive ? 'bg-ink/8 text-ink' : 'text-ink-2 hover:bg-ink/5 hover:text-ink',
      )
    }
  >
    <Icon size={16} aria-hidden />
    {label}
  </NavLink>
);

function SignOutButton() {
  async function signOut() {
    try {
      await api('/auth/logout', { method: 'POST' });
      clearSession();
    } catch {
      // The cookie is HTTP-only, so only the server can remove it.
      toast('You are still signed in. Check your connection and try again.', { isError: true });
    }
  }
  return (
    <IconButton label="Sign out" onClick={signOut}>
      <LogOut size={16} aria-hidden />
    </IconButton>
  );
}
