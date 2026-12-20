import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// The tests run west of UTC, where wrong date handling shows up.
if (process.env.VITEST) process.env.TZ = 'America/Toronto'

export default defineConfig({
  base: './', // relative paths, so the same build works at / and on GitHub Pages
  plugins: [react()],
  server: {
    // The browser sees one origin, so the API needs no CORS rules and the
    // session cookie can stay SameSite=Strict.
    proxy: { '/dashboard': process.env.API_URL ?? 'http://localhost:8080' },
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['src/test-setup.ts'],
  },
})
