// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App.jsx';
import { demoSnapshot } from '../server/demo.js';
import { makePlan } from '../server/ai/plan.js';
import { DEMO_FAMILY, DEMO_LOC } from './demo.js';

vi.mock('leaflet', () => {
  const layer = () => ({ addTo: vi.fn().mockReturnThis() });
  return {
    default: {
      map: () => ({ setView: vi.fn().mockReturnThis(), remove: vi.fn() }),
      tileLayer: layer,
      polygon: layer,
      circleMarker: layer,
    },
  };
});
vi.mock('leaflet/dist/leaflet.css', () => ({}));

const respond = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });

/** A fake backend: a demo snapshot, and plan cards built by the real planner (no Gemini key, so rule-based). */
function fakeBackend({ snapshotError } = {}) {
  const fetch = vi.fn(async (url, options) => {
    if (url.startsWith('/api/snapshot')) {
      return snapshotError
        ? respond({ error: snapshotError }, 502)
        : respond(demoSnapshot(28.61, 77.21, 15));
    }
    if (url === '/api/plan') {
      const { members } = JSON.parse(options.body);
      delete process.env.GEMINI_API_KEY;
      return respond(
        await makePlan({ snapshot: demoSnapshot(28.61, 77.21, 15), members, lang: 'en' }),
      );
    }
    return respond({}, 404);
  });
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

const startDemo = async () => {
  await userEvent.click(screen.getByRole('button', { name: /Try demo/ }));
  return screen.findByRole('region', { name: 'Air right now' });
};
const goTo = (name) =>
  userEvent.click(within(screen.getByRole('navigation')).getByRole('button', { name }));

beforeEach(() => {
  vi.stubGlobal('SpeechSynthesisUtterance', class {});
  vi.stubGlobal('speechSynthesis', { cancel: vi.fn(), speak: vi.fn() });
});
afterEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
  window.history.pushState({}, '', '/');
});

describe('first visit', () => {
  it('asks about the family and has no navigation yet', () => {
    fakeBackend();
    render(<App />);
    expect(screen.getByRole('heading', { name: 'Your family' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation')).toBeNull();
    expect(screen.getByRole('link', { name: 'Skip to content' })).toHaveAttribute('href', '#main');
  });

  it('opens the demo with a clear "not real data" banner', async () => {
    fakeBackend();
    render(<App />);
    await startDemo();
    expect(screen.getByText(/synthetic scenario, not real air quality/)).toBeInTheDocument();
    expect(screen.getByRole('navigation')).toBeInTheDocument();
  });

  it('remembers a finished setup and skips straight to today', async () => {
    fakeBackend();
    localStorage.setItem('loc', JSON.stringify(DEMO_LOC));
    localStorage.setItem('family', JSON.stringify(DEMO_FAMILY));
    render(<App />);
    expect(await screen.findByRole('region', { name: 'Air right now' })).toBeInTheDocument();
  });
});

describe('using the app', () => {
  it('walks through every tab', async () => {
    fakeBackend();
    render(<App />);
    await startDemo();
    await goTo('Room');
    expect(screen.getByLabelText(/Room volume/)).toBeInTheDocument();
    await goTo('Trips');
    expect(screen.getByText('Walk')).toBeInTheDocument();
    await goTo('Sky Check');
    expect(screen.getByText('Take a photo')).toBeInTheDocument();
    await goTo('Today');
    expect(screen.getByRole('region', { name: 'Air right now' })).toBeInTheDocument();
  });

  it('makes a plan for the whole family and opens the share card', async () => {
    const fetch = fakeBackend();
    render(<App />);
    await startDemo();
    await goTo('Plans');
    await userEvent.click(screen.getByRole('button', { name: "Make today's plan" }));
    expect(await screen.findAllByRole('article')).toHaveLength(DEMO_FAMILY.length);
    const body = JSON.parse(fetch.mock.calls.find(([url]) => url === '/api/plan')[1].body);
    expect(body).toMatchObject({ demo: true, lang: 'en', lat: DEMO_LOC.lat });
    expect(body.members).toHaveLength(3);

    await userEvent.click(screen.getAllByRole('button', { name: 'Share to WhatsApp' })[0]);
    expect(screen.getByRole('dialog', { name: 'Share card' })).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('switches language, labelling the page for screen readers', async () => {
    fakeBackend();
    render(<App />);
    await startDemo();
    await userEvent.selectOptions(screen.getByLabelText('Language'), 'hi');
    expect(document.documentElement.lang).toBe('hi');
    expect(
      within(screen.getByRole('navigation')).getByRole('button', { name: 'आज' }),
    ).toBeInTheDocument();
  });

  it('goes back to the setup screen from settings', async () => {
    fakeBackend();
    render(<App />);
    await startDemo();
    await userEvent.click(screen.getByRole('button', { name: 'Family settings' }));
    expect(screen.getByRole('heading', { name: 'Your family' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation')).toBeNull();
  });
});

describe('when something goes wrong', () => {
  it('shows the data problem as an alert and stays on a loading state', async () => {
    fakeBackend({ snapshotError: 'open-meteo.com → HTTP 502' });
    render(<App />);
    await userEvent.click(screen.getByRole('button', { name: /Try demo/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('open-meteo.com → HTTP 502');
    expect(screen.getByText('Loading…')).toBeInTheDocument();
  });

  it('shows a plan problem as an alert and lets the person retry', async () => {
    const fetch = fakeBackend();
    render(<App />);
    await startDemo();
    await goTo('Plans');
    fetch.mockImplementation(async (url) =>
      url === '/api/plan'
        ? respond({ error: 'Invalid lat/lon/members' }, 400)
        : respond(demoSnapshot()),
    );
    await userEvent.click(screen.getByRole('button', { name: "Make today's plan" }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid lat/lon/members');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: "Make today's plan" })).toBeEnabled(),
    );
  });
});
