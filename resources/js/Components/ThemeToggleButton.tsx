import React, { useEffect, useState } from 'react';
import { Sun, Moon } from 'lucide-react';

export function useDarkTheme() {
    const [dark, setDark] = useState<boolean>(() => {
        if (typeof window === 'undefined') return false;
        return localStorage.getItem('ff_theme') === 'dark';
    });

    useEffect(() => {
        const root = document.documentElement;
        if (dark) {
            root.classList.add('dark');
            localStorage.setItem('ff_theme', 'dark');
        } else {
            root.classList.remove('dark');
            localStorage.setItem('ff_theme', 'light');
        }
    }, [dark]);

    return { dark, toggleTheme: () => setDark((d) => !d) };
}

export function ThemeToggleButton() {
    const { dark, toggleTheme } = useDarkTheme();

    return (
        <button
            type="button"
            onClick={toggleTheme}
            className="w-8 h-8 rounded-full bg-slate-100/90 hover:bg-slate-200 text-slate-700 flex items-center justify-center border border-slate-200/60 shadow-2xs transition-all active:scale-95 shrink-0"
            title={dark ? 'Light Mode' : 'Dark Mode'}
        >
            {dark ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5" />}
        </button>
    );
}
