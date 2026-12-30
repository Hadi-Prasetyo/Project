import { Moon, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';

type Scheme = 'light' | 'dark';

function readInitialScheme(): Scheme {
  if (typeof document === 'undefined') return 'light';
  const stored = localStorage.getItem('myteam-color-scheme');
  if (stored === 'dark' || stored === 'light') return stored;
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

export function ThemeToggle() {
  const [scheme, setScheme] = useState<Scheme>(readInitialScheme);

  useEffect(() => {
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) meta.setAttribute('content', scheme);
    document.documentElement.dataset.theme = scheme;
    try {
      localStorage.setItem('myteam-color-scheme', scheme);
    } catch {
      // Ignore blocked storage
    }
  }, [scheme]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'myteam-color-scheme') {
        if (e.newValue === 'dark' || e.newValue === 'light') {
          setScheme(e.newValue);
        }
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const nextScheme: Scheme = scheme === 'light' ? 'dark' : 'light';

  return (
    <button
      type="button"
      onClick={() => setScheme(nextScheme)}
      className="inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
        color: 'var(--text-primary)',
      }}
      aria-label={
        scheme === 'light'
          ? 'Beralih ke tema Dark Studio'
          : 'Beralih ke tema Nordic Calm Light'
      }
    >
      {scheme === 'light' ? (
        <>
          <Moon className="h-4 w-4" aria-hidden="true" />
          <span>Dark Studio</span>
        </>
      ) : (
        <>
          <Sun className="h-4 w-4" aria-hidden="true" />
          <span>Nordic Light</span>
        </>
      )}
    </button>
  );
}
