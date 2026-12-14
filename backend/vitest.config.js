import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.js'],
    globalSetup: ['tests/setup/global.js'],
    setupFiles: ['tests/setup/env.js'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: [
        'app.js',
        'db.js',
        'routes/**',
        'services/**',
        'models/**',
        'middleware/**'
      ]
    }
  }
});