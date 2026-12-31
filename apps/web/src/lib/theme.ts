import { useSyncExternalStore } from 'react';

export type ThemeChoice = 'system' | 'light' | 'dark';

const KEY = 'applyflow-theme'; // Also read by public/theme.js.
const CANVAS = { light: '#f4f6f6', dark: '#0d1011' };
const systemDark = matchMedia('(prefers-color-scheme: dark)');
const listeners = new Set<() => void>();

function read(): ThemeChoice {
  try {
    const stored = localStorage.getItem(KEY);
    return stored === 'light' || stored === 'dark' ? stored : 'system';
  } catch {
    return 'system';
  }
}

let choice = read();

function apply() {
  const theme = choice === 'system' ? (systemDark.matches ? 'dark' : 'light') : choice;
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', CANVAS[theme]);
  listeners.forEach((notify) => notify());
}

export function setTheme(next: ThemeChoice) {
  choice = next;
  try {
    if (next === 'system') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, next);
  } catch {
    // Without storage the choice still lasts until the page is closed.
  }
  apply();
}

systemDark.addEventListener('change', apply);
// Keeps other open tabs in step.
addEventListener('storage', (event) => {
  if (event.key === KEY || event.key === null) {
    choice = read();
    apply();
  }
});
apply();

const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => listeners.delete(notify);
};

export const useTheme = () => useSyncExternalStore(subscribe, () => choice);
