// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Strip } from './components/Strip.jsx';
import { Scene } from './components/Scene.jsx';
import { RoomCalc } from './components/RoomCalc.jsx';
import { Ledger } from './components/Ledger.jsx';
import { PlanCards } from './components/Plans.jsx';
import { t, LANGS } from './i18n.js';
import { demoSnapshot } from '../server/demo.js';

const snap = demoSnapshot();
const family = [
  { id: 'a', name: 'Aarav', age: 8, activity: 'moderate', startHour: 7, durationH: 2 },
];

describe('UI render (server-side)', () => {
  it('hero shows the PM2.5 reading, status, and the real humidity/wind/ventilation stats', () => {
    const html = renderToStaticMarkup(<Strip snap={snap} lang="en" place="Delhi" />);
    expect(html).toContain('aria-label="Air right now"');
    expect(html).toContain(String(Math.round(snap.hours[snap.nowIndex].pm25c)));
    expect(html).toMatch(/Humidity/i);
    expect(html).toMatch(/km\/h/);
    expect(html).toContain('At least');
  });
  it('decorative art is hidden from assistive tech and every scene mode renders', () => {
    for (const mode of ['clean', 'hazy', 'smog', 'night'])
      expect(renderToStaticMarkup(<Scene mode={mode} />)).toContain('aria-hidden="true"');
  });
  it('hourly list is a labelled list with a best-window highlight', () => {
    const html = renderToStaticMarkup(<Strip snap={snap} lang="en" place="x" />);
    expect(html).toContain('role="list"');
    expect((html.match(/<li /g) || []).length).toBe(24);
  });
  it('room calculator and trips ledger render without crashing', () => {
    expect(renderToStaticMarkup(<RoomCalc snap={snap} lang="en" />)).toContain('Time to clean');
    expect(renderToStaticMarkup(<Ledger snap={snap} family={family} lang="en" />)).toContain(
      'Walk',
    );
  });
  it('plan cards expose listen and share buttons and the deterministic dose figures', () => {
    const plan = {
      cards: [
        {
          member_id: 'a',
          name: 'Aarav',
          age: 8,
          risk: 'high',
          headline: null,
          tips: [{ text: 'Go later.', physics: 'Deeper mixing layer.' }],
          numbers: {
            baseline: { startHour: 7 },
            recommended: { startHour: 14 },
            doseSavedUg: 704,
            cigarettesSaved: 2,
          },
        },
      ],
    };
    const html = renderToStaticMarkup(<PlanCards plan={plan} lang="en" onShare={() => {}} />);
    expect(html).toContain('704');
    expect(html).toMatch(/Read aloud/);
    expect(html).toMatch(/Share to WhatsApp/);
  });
  it('every UI string key has all four languages', () => {
    for (const k of [
      'today',
      'plans',
      'room',
      'sky',
      'ledger',
      'best',
      'saved',
      'cig',
      'humidity',
      'wind',
      'vent',
      'now',
      'next24',
    ]) {
      for (const l of Object.keys(LANGS)) expect(t(l, k), `${k}/${l}`).toBeTruthy();
      expect(t('hi', k)).not.toBe(undefined);
    }
  });
});
