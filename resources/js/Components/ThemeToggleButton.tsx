import React, { useEffect, useState } from 'react';
import { Sun, Moon } from 'lucide-react';

const THEME_KEY = 'atrbd_theme';
const LEGACY_THEME_KEY = 'ff_theme';

export function useDarkTheme() {
    const [dark, setDark] = useState<boolean>(() => {
        if (typeof window === 'undefined') return false;
        const stored = localStorage.getItem(THEME_KEY);
        if (stored === 'dark' || stored === 'light') return stored === 'dark';
        return localStorage.getItem(LEGACY_THEME_KEY) === 'dark';
    });

    useEffect(() => {
        const root = document.documentElement;
        const mode = dark ? 'dark' : 'light';
        if (dark) {
            root.classList.add('dark');
        } else {
            root.classList.remove('dark');
        }
        localStorage.setItem(THEME_KEY, mode);
        localStorage.setItem(LEGACY_THEME_KEY, mode);
    }, [dark]);

    return { dark, toggleTheme: () => setDark((d) => !d) };
}

export function ThemeToggleButton() {
    const { dark, toggleTheme } = useDarkTheme();

    return (
        <button
            type="button"
            onClick={toggleTheme}
            className="w-8 h-8 rounded-full bg-slate-100/90 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-amber-300 flex items-center justify-center border border-slate-200/60 dark:border-slate-700 shadow-2xs transition-all active:scale-95 shrink-0"
            title={dark ? 'Light Mode' : 'Dark Mode'}
            aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-pressed={dark}
        >
            {dark ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5" />}
        </button>
    );
}
