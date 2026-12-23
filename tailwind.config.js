import defaultTheme from 'tailwindcss/defaultTheme';
import forms from '@tailwindcss/forms';

/** @type {import('tailwindcss').Config} */
export default {
    darkMode: 'class',
    content: [
        './vendor/laravel/framework/src/Illuminate/Pagination/resources/views/*.blade.php',
        './storage/framework/views/*.php',
        './resources/views/**/*.blade.php',
        './resources/js/**/*.tsx',
        './resources/js/**/*.ts',
    ],

    theme: {
        extend: {
            colors: {
                brand: {
                    50: '#f0fdf4',
                    100: '#dcfce7',
                    200: '#bbf7d0',
                    300: '#86efac',
                    400: '#4ade80',
                    500: '#16a34a',
                    600: '#0a6b0a',
                    700: '#064e06',
                    800: '#065f46',
                    900: '#064e3b',
                },
                secondary: {
                    DEFAULT: '#047857',
                    50: '#ecfdf5',
                    500: '#10b981',
                    600: '#047857',
                },
                accent: {
                    DEFAULT: '#f59e0b',
                    50: '#fffbeb',
                    500: '#f59e0b',
                    600: '#d97706',
                },
                surface: '#f0fdf4',
                charcoal: '#0f172a',
                mutedText: '#64748b',
            },
            fontFamily: {
                sans: ['var(--ui-font-family)', 'Bornomala', 'Hind Siliguri', 'Inter', ...defaultTheme.fontFamily.sans],
                bengali: ['var(--ui-font-family)', 'Bornomala', 'Hind Siliguri', ...defaultTheme.fontFamily.sans],
            },
            boxShadow: {
                'card': '0 10px 40px -10px rgba(15, 23, 42, 0.06), 0 2px 6px -1px rgba(10, 107, 10, 0.04)',
                'card-hover': '0 20px 40px -12px rgba(10, 107, 10, 0.16), 0 6px 14px -4px rgba(15, 23, 42, 0.06)',
            },
        },
    },

    plugins: [forms],
};
