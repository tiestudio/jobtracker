import { useEffect, useState } from 'preact/hooks';

// Light or dark appearance, applied as a data-theme attribute on <html>.
// Until the user picks one, the OS preference decides the starting theme;
// after that their choice sticks.
//
// Stored in localStorage rather than chrome.storage: it's shared by all of
// the extension's pages (same origin), it can be read synchronously before
// the first render (no flash of the wrong theme), and its `storage` event
// keeps an open side panel and dashboard in sync.
export type Theme = 'light' | 'dark';

const KEY = 'theme';

function read(): Theme {
  const v = localStorage.getItem(KEY);
  if (v === 'light' || v === 'dark') return v;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function apply(theme: Theme): void {
  document.documentElement.setAttribute('data-theme', theme);
}

// Call once per page, before rendering.
export function initTheme(): void {
  apply(read());
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) apply(read());
  });
}

export function useTheme(): [Theme, (theme: Theme) => void] {
  const [theme, setThemeState] = useState<Theme>(read);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => e.key === KEY && setThemeState(read());
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  function setTheme(next: Theme) {
    localStorage.setItem(KEY, next);
    apply(next);
    setThemeState(next);
  }

  return [theme, setTheme];
}
