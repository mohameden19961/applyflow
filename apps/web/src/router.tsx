import { createBrowserRouter } from 'react-router';
import { AppShell } from './components/app-shell';
import { NotFound, RouteError } from './pages/errors';
import { LoginPage, RegisterPage } from './pages/sign-in';

export const router = createBrowserRouter([
  {
    ErrorBoundary: RouteError,
    HydrateFallback: () => null,
    children: [
      { path: 'login', Component: LoginPage },
      { path: 'register', Component: RegisterPage },
      {
        Component: AppShell,
        children: [
          {
            // Errors inside a page keep the navigation usable.
            ErrorBoundary: RouteError,
            children: [
              {
                index: true,
                lazy: async () => ({ Component: (await import('./pages/overview')).OverviewPage }),
              },
              {
                path: 'applications',
                lazy: async () => ({
                  Component: (await import('./pages/applications')).ApplicationsPage,
                }),
              },
              {
                path: 'applications/:id',
                lazy: async () => ({
                  Component: (await import('./pages/application')).ApplicationPage,
                }),
              },
              {
                path: 'interviews',
                lazy: async () => ({
                  Component: (await import('./pages/interviews')).InterviewsPage,
                }),
              },
              {
                path: 'companies',
                lazy: async () => ({
                  Component: (await import('./pages/companies')).CompaniesPage,
                }),
              },
              {
                path: 'companies/:id',
                lazy: async () => ({ Component: (await import('./pages/company')).CompanyPage }),
              },
              {
                path: 'settings',
                lazy: async () => ({ Component: (await import('./pages/settings')).SettingsPage }),
              },
              { path: '*', Component: NotFound },
            ],
          },
        ],
      },
    ],
  },
]);
