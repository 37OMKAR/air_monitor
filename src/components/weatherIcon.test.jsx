// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { WeatherIcon } from './WeatherIcon.jsx';

describe('WeatherIcon', () => {
  it.each([
    ['red', 'smog lines', 'path'],
    ['amber', 'sun behind a cloud', 'circle'],
    ['green', 'sun with rays', 'line'],
    ['unknown', 'sun (default)', 'line'],
  ])('draws %s as %s, hidden from screen readers', (level, _what, shape) => {
    const { container } = render(<WeatherIcon level={level} />);
    const svg = container.querySelector('svg');
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg.querySelector(shape)).not.toBeNull();
  });

  it('draws eight sun rays for good air', () => {
    const { container } = render(<WeatherIcon level="green" />);
    expect(container.querySelectorAll('line')).toHaveLength(8);
  });
});
