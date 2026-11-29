import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': 'http://localhost:8080' } },
  test: {
    environment: 'node', // DOM tests opt in with `// @vitest-environment jsdom`
    include: ['src/**/*.test.{js,jsx}', 'server/**/*.test.js'],
    setupFiles: ['./src/testing/setup.js'],
    coverage: {
      provider: 'v8',
      include: ['src/**', 'server/**'],
      exclude: ['**/*.test.*', 'src/testing/**', 'server/testing/**', 'src/main.jsx'],
      reporter: ['text-summary', 'text'],
      // The build fails if coverage drops below these floors.
      thresholds: { statements: 95, lines: 95, functions: 95, branches: 85 },
    },
  },
});
