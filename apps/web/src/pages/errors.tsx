import { useEffect } from 'react';
import { useRouteError } from 'react-router';
import { Button, ButtonLink } from '../components/button';
import { EmptyState } from '../components/page';

export const NotFound = () => (
  <div className="mx-auto max-w-lg p-6 pt-24">
    <title>Page not found · ApplyFlow</title>
    <EmptyState
      heading="h1"
      title="Page not found"
      action={<ButtonLink to="/">Go to overview</ButtonLink>}
    >
      The address may be mistyped, or the page may have moved.
    </EmptyState>
  </div>
);

/** Shown when rendering fails, or when a page's code no longer exists after a new release. */
export function RouteError() {
  const error = useRouteError();
  useEffect(() => console.error(error), [error]);
  return (
    <div role="alert" className="mx-auto max-w-lg p-6 pt-24">
      <title>Something went wrong · ApplyFlow</title>
      <EmptyState
        heading="h1"
        title="This page did not load"
        action={<Button onClick={() => location.reload()}>Reload</Button>}
      >
        ApplyFlow may have been updated while this tab was open. Reloading usually fixes it, and
        your saved data is not affected.
      </EmptyState>
    </div>
  );
}
