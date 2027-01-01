'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';

import { DEFAULT_MODE, MODE_STORAGE_KEY, isMode, type Mode } from '@/lib/themes';

interface ThemeContextValue {
  mode: Mode;
  setMode: (next: Mode) => void;
  toggleMode: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  mode: DEFAULT_MODE,
  setMode: () => {},
  toggleMode: () => {},
});

function readInitialMode(): Mode {
  if (typeof window === 'undefined') return DEFAULT_MODE;
  // The script in layout.tsx has already applied the saved choice.
  const applied = document.documentElement.dataset.mode;
  return isMode(applied) ? applied : DEFAULT_MODE;
}

/** Light or dark, kept on <html data-mode> and saved on this device. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<Mode>(readInitialMode);

  const setMode = useCallback((next: Mode) => {
    setModeState(next);
    document.documentElement.dataset.mode = next;
    try {
      localStorage.setItem(MODE_STORAGE_KEY, next);
    } catch {
      // Private browsing: the choice still holds for this tab.
    }
  }, []);

  const toggleMode = useCallback(() => {
    setMode(mode === 'dark' ? 'light' : 'dark');
  }, [mode, setMode]);

  useEffect(() => {
    function onStorage(e: StorageEvent) {
      if (e.key !== MODE_STORAGE_KEY || !isMode(e.newValue)) return;
      setModeState(e.newValue);
      document.documentElement.dataset.mode = e.newValue;
    }
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  return (
    <ThemeContext.Provider value={{ mode, setMode, toggleMode }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
