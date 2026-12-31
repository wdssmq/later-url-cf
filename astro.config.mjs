import solid from '@astrojs/solid-js'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'astro/config'

// https://astro.build/config
export default defineConfig({
    root: 'ui',
    srcDir: 'ui/src',
    outDir: 'dist',
    integrations: [
        solid(),
    ],
    vite: {
        plugins: [
            tailwindcss(),
        ],
        server: {
            proxy: {
                '/api': 'http://127.0.0.1:8787',
                '/add': 'http://127.0.0.1:8787',
                '/list': 'http://127.0.0.1:8787',
            },
        },
    },
})
