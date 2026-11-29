// Runs before every test file: DOM matchers, and clean-up between component tests.
import { afterEach } from 'vitest';
import '@testing-library/jest-dom/vitest';

afterEach(async () => {
  if (typeof document === 'undefined') return; // server tests run without a DOM
  const { cleanup } = await import('@testing-library/react');
  cleanup();
});
