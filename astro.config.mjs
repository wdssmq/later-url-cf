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
    },
})
