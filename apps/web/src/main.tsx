import './lib/zod-config';
import { QueryClientProvider } from '@tanstack/react-query';
import { SpeedInsights } from '@vercel/speed-insights/react';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router/dom';
import { Toaster } from './components/toast';
import { queryClient } from './lib/queries';
import { withoutDetails } from './lib/speed-insights';
import './lib/theme';
import { router } from './router';
import './styles.css';

const root = document.getElementById('root');
if (!root) throw new Error('index.html has no #root element');

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      <Toaster />
    </QueryClientProvider>
    {import.meta.env.ON_VERCEL && <SpeedInsights beforeSend={withoutDetails} />}
  </StrictMode>,
);
