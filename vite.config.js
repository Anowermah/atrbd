import { defineConfig } from 'vite';
import laravel from 'laravel-vite-plugin';
import react from '@vitejs/plugin-react';

export default defineConfig({
    build: {
        emptyOutDir: true,
        target: 'es2020',
        rollupOptions: {
            output: {
                manualChunks(id) {
                    if (id.includes('node_modules')) {
                        if (
                            id.includes('react-dom') ||
                            id.includes('/react/') ||
                            id.includes('\\react\\') ||
                            id.includes('@inertiajs')
                        ) {
                            return 'framework-vendor';
                        }
                        if (id.includes('lucide-react') || id.includes('@headlessui')) {
                            return 'ui-vendor';
                        }
                    }
                },
            },
        },
    },
    plugins: [
        laravel({
            input: 'resources/js/app.tsx',
            refresh: true,
        }),
        react(),
    ],
});
