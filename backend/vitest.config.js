import { defineConfig } from 'vitest/config';

process.env.NODE_OPTIONS = [process.env.NODE_OPTIONS, '--import tsx']
  .filter(Boolean)
  .join(' ');

const jsToTs = {
  name: 'js-to-ts',
  enforce: 'pre',
  async resolveId(source, importer, options) {
    if (importer && source.startsWith('.') && source.endsWith('.js')) {
      const resolved = await this.resolve(
        source.replace(/\.js$/, '.ts'),
        importer,
        { ...options, skipSelf: true }
      );

      if (resolved) return resolved;
    }

    return null;
  }
};

export default defineConfig({
  plugins: [jsToTs],
  test: {
    environment: 'node',
    include: ['tests/**/*.test.{js,ts}'],
    globalSetup: ['tests/setup/global.js'],
    setupFiles: ['tests/setup/env.js'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: [
        'app.{js,ts}',
        'db.{js,ts}',
        'routes/**',
        'services/**',
        'models/**',
        'middleware/**'
      ]
    }
  }
});