import { useState } from 'react';
import { store } from './storage.js';

// The first value is set by public/theme.js before the page is drawn.
export function useTheme() {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme ?? 'light');
  const toggle = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    store('baari-theme', next);
    setTheme(next);
  };
  return [theme, toggle];
}
