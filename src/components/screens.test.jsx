// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Live } from './Live.jsx';
import { MapView } from './MapView.jsx';
import { TabContent } from './TabContent.jsx';
import { demoSnapshot } from '../../server/demo.js';
import { DEMO_FAMILY } from '../demo.js';

const leaflet = vi.hoisted(() => {
  const layer = () => ({ addTo: vi.fn().mockReturnThis() });
  return {
    map: { setView: vi.fn().mockReturnThis(), remove: vi.fn() },
    layer,
    polygon: vi.fn(layer),
    circleMarker: vi.fn(layer),
    tileLayer: vi.fn(layer),
  };
});
vi.mock('leaflet', () => ({
  default: {
    map: vi.fn(() => leaflet.map),
    tileLayer: leaflet.tileLayer,
    polygon: leaflet.polygon,
    circleMarker: leaflet.circleMarker,
  },
}));
vi.mock('leaflet/dist/leaflet.css', () => ({}));

const snap = demoSnapshot(28.61, 77.21, 15);

afterEach(() => vi.clearAllMocks());

describe('Live', () => {
  const geo = { mode: 'walking', speed: 1.5, error: null };

  it('shows the travel mode and speed, and offers to enable the step sensor', async () => {
    const start = vi.fn();
    render(<Live snap={snap} geo={geo} motion={{ on: false, start }} lang="en" />);
    expect(screen.getByText(/walking/)).toBeInTheDocument();
    expect(screen.getByText(/5 km\/h/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Enable step sensor' }));
    expect(start).toHaveBeenCalled();
  });

  it('shows cadence, activity and the cigarette cost of an hour at that effort', () => {
    render(
      <Live
        snap={snap}
        geo={geo}
        motion={{ on: true, spm: 118, activity: 'moderate' }}
        lang="en"
      />,
    );
    expect(screen.getByText(/118 steps\/min → moderate/)).toBeInTheDocument();
    expect(screen.getByText(/cigarettes\/h outdoors \(adult\)/)).toBeInTheDocument();
  });

  it('shows a sensor error', () => {
    render(
      <Live
        snap={snap}
        geo={{ ...geo, error: 'User denied Geolocation' }}
        motion={{ on: false, start: vi.fn() }}
        lang="en"
      />,
    );
    expect(screen.getByText('User denied Geolocation')).toBeInTheDocument();
  });

  it('shows no speed when the device does not report one', () => {
    render(
      <Live
        snap={snap}
        geo={{ mode: 'unknown', speed: null }}
        motion={{ on: false, start: vi.fn() }}
        lang="en"
      />,
    );
    expect(screen.queryByText(/km\/h/)).toBeNull();
  });
});

describe('MapView', () => {
  it('draws satellite tiles, the upwind wedge, every fire and the user', () => {
    const { unmount } = render(<MapView snap={snap} here={null} />);
    expect(leaflet.map.setView).toHaveBeenCalledWith([28.61, 77.21], 6);
    expect(leaflet.tileLayer.mock.calls[0][0]).toContain('VIIRS_NOAA20');
    expect(leaflet.polygon).toHaveBeenCalledTimes(1);
    expect(leaflet.circleMarker).toHaveBeenCalledTimes(snap.fires.length + 1);
    unmount();
    expect(leaflet.map.remove).toHaveBeenCalled();
  });

  it('puts the user marker at their live position when known', () => {
    render(<MapView snap={snap} here={{ lat: 1, lon: 2 }} />);
    expect(leaflet.circleMarker.mock.calls.at(-1)[0]).toEqual([1, 2]);
  });

  it('skips the wedge when the upwind direction is unknown', () => {
    const noWind = { ...snap, hours: snap.hours.map((h) => ({ ...h, d850: null })) };
    render(<MapView snap={noWind} here={null} />);
    expect(leaflet.polygon).not.toHaveBeenCalled();
  });

  it('explains the legend with the real limits', () => {
    render(<MapView snap={snap} here={null} />);
    expect(screen.getByText(/upwind ±30°, 400 km/)).toBeInTheDocument();
  });
});

describe('TabContent', () => {
  const base = {
    snap,
    lang: 'en',
    family: DEMO_FAMILY,
    plan: { plan: null, busy: false, request: vi.fn() },
    onShare: vi.fn(),
    sensors: { geo: { mode: 'still', speed: 0 }, motion: { on: false, start: vi.fn() } },
  };

  it.each([
    ['today', () => screen.findByRole('region', { name: 'Air right now' })],
    ['room', () => screen.findByLabelText(/Room volume/)],
    ['ledger', () => screen.findByLabelText('km')],
    ['sky', () => screen.findByText('Take a photo')],
  ])('renders the %s tab', async (tab, find) => {
    render(<TabContent tab={tab} {...base} />);
    expect(await find()).toBeInTheDocument();
  });

  it('offers to make a plan before there is one, and is busy while waiting', async () => {
    const request = vi.fn();
    const { rerender } = render(
      <TabContent tab="plans" {...base} plan={{ plan: null, busy: false, request }} />,
    );
    await userEvent.click(screen.getByRole('button', { name: "Make today's plan" }));
    expect(request).toHaveBeenCalled();
    rerender(<TabContent tab="plans" {...base} plan={{ plan: null, busy: true, request }} />);
    expect(screen.getByRole('button', { name: 'Loading…' })).toBeDisabled();
  });

  it('shows the plan cards once there is a plan', () => {
    const plan = {
      plan: {
        cards: [
          {
            member_id: 'a',
            name: 'Aarav',
            age: 8,
            risk: 'low',
            tips: [{ text: 'Go later', physics: 'Mixing' }],
            numbers: { cigarettesSaved: 1, doseSavedUg: 300, changed: false },
          },
        ],
      },
    };
    render(<TabContent tab="plans" {...base} plan={plan} />);
    expect(screen.getByRole('heading', { name: 'Aarav' })).toBeInTheDocument();
  });
});
