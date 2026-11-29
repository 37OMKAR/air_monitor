// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BottomNav, Header, TABS } from './Chrome.jsx';
import { PageHero } from './PageHero.jsx';

afterEach(cleanup);

describe('Header', () => {
  it('shows the app name and switches language', async () => {
    const onLang = vi.fn();
    render(<Header lang="en" onLang={onLang} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Saans');
    await userEvent.selectOptions(screen.getByLabelText('Language'), 'pa');
    expect(onLang).toHaveBeenCalledWith('pa');
  });
  it('offers the four languages', () => {
    render(<Header lang="en" onLang={vi.fn()} />);
    expect(within(screen.getByLabelText('Language')).getAllByRole('option')).toHaveLength(4);
  });
});

describe('BottomNav', () => {
  it('marks the current tab and selects another on click', async () => {
    const onTab = vi.fn();
    render(<BottomNav tab="room" lang="en" onTab={onTab} onSettings={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Room' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('button', { name: 'Plans' })).not.toHaveAttribute('aria-current');
    await userEvent.click(screen.getByRole('button', { name: 'Plans' }));
    expect(onTab).toHaveBeenCalledWith('plans');
  });
  it('has a tab for every screen plus settings', async () => {
    const onSettings = vi.fn();
    render(<BottomNav tab="today" lang="en" onTab={vi.fn()} onSettings={onSettings} />);
    expect(within(screen.getByRole('navigation')).getAllByRole('button')).toHaveLength(
      TABS.length + 1,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Family settings' }));
    expect(onSettings).toHaveBeenCalled();
  });
  it('is labelled in the chosen language', () => {
    render(<BottomNav tab="today" lang="hi" onTab={vi.fn()} onSettings={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'आज' })).toBeInTheDocument();
  });
});

describe('PageHero', () => {
  it('shows the title, subtitle and big number with its unit', () => {
    render(<PageHero title="Room" subtitle="Compare" big="33" unit="µg/m³" />);
    expect(screen.getByRole('heading', { name: 'Room' })).toBeInTheDocument();
    expect(screen.getByText('33')).toBeInTheDocument();
    expect(screen.getByText('µg/m³')).toBeInTheDocument();
  });
  it('omits the number when there is none', () => {
    render(<PageHero title="Sky" />);
    expect(screen.queryByText('µg/m³')).toBeNull();
  });
});
