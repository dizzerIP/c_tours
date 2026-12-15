import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['e2e/**/*.e2e.test.js'],
    testTimeout: 60000,
    hookTimeout: 60000,
    fileParallelism: false
  }
});