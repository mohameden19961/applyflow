import { useSyncExternalStore } from 'react';

interface Toast {
  id: number;
  message: string;
  isError: boolean;
}

let toasts: readonly Toast[] = [];
let nextId = 1;
const listeners = new Set<() => void>();

function update(next: readonly Toast[]) {
  toasts = next;
  listeners.forEach((notify) => notify());
}

/** Confirms something that happened, or reports a failure with no place of its own. */
export function toast(message: string, { isError = false } = {}) {
  const id = nextId++;
  update([...toasts.slice(-2), { id, message, isError }]);
  setTimeout(() => update(toasts.filter((item) => item.id !== id)), isError ? 8000 : 4000);
}

const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => listeners.delete(notify);
};

export function Toaster() {
  const items = useSyncExternalStore(subscribe, () => toasts);
  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-4 bottom-20 z-50 flex flex-col items-center gap-2 md:bottom-6"
    >
      {items.map((item) => (
        <p
          key={item.id}
          className="toast max-w-sm rounded-lg bg-ink px-4 py-2.5 font-medium text-surface shadow-lg"
        >
          {item.isError && <span className="sr-only">Error: </span>}
          {item.message}
        </p>
      ))}
    </div>
  );
}
