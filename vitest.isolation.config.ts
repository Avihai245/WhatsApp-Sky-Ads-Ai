import { defineConfig } from 'vitest/config';

// Tenant-isolation suite. Needs a running local Supabase
// (`npm run db:start`) and, for the HTTP half, a running app
// (see tests/isolation/README.md). Kept apart from `npm test`, which
// must stay runnable with no services at all.
export default defineConfig({
  resolve: {
    tsconfigPaths: true,
    alias: {
      "@app-catalogues": new URL("./src/i18n/catalogues.ts", import.meta.url).pathname,
    },
  },
  test: {
    environment: 'node',
    include: ['tests/isolation/**/*.test.ts'],
    testTimeout: 30_000,
    hookTimeout: 60_000,
    env: {
      ENCRYPTION_KEY: process.env.ENCRYPTION_KEY ?? '0'.repeat(64),
    },
  },
});
