import { defineConfig } from 'vitest/config';

// Test delle Security Rules: richiedono gli emulatori accesi ("npm run emulators") e svuotano il loro database.
export default defineConfig({
  test: {
    include: ['tests/rules/**/*.test.ts'],
    environment: 'node',
    fileParallelism: false,
    testTimeout: 20000,
  },
});
