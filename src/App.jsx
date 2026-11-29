import React, { Suspense, lazy, useEffect, useState } from 'react';
import { t } from './i18n.js';
import { getPlan } from './api.js';
import { useGeo, useMotion, useSnapshot } from './hooks.js';
import { load, save } from './storage.js';
import { BLANK_FAMILY, DEMO_FAMILY, DEMO_LOC, isDemoUrl } from './demo.js';
import { BottomNav, Header } from './components/Chrome.jsx';
import {
  Setup,
  Strip,
  Live,
  PlanCards,
  ShareModal,
  RoomCalc,
  SkyCheck,
  Ledger,
} from './components.jsx';

// Leaflet is large, so the map loads only when the Today tab is shown.
const MapView = lazy(() =>
  import('./components/MapView.jsx').then((m) => ({ default: m.MapView })),
);

const placeName = (snap) =>
  snap.meta.demo ? 'Delhi (demo)' : `${snap.meta.lat.toFixed(2)}, ${snap.meta.lon.toFixed(2)}`;

export default function App() {
  const [lang, setLang] = useState(() => load('lang', 'en'));
  const [family, setFamily] = useState(
    () => load('family', null) ?? (isDemoUrl() ? DEMO_FAMILY : BLANK_FAMILY),
  );
  const [loc, setLoc] = useState(() => load('loc', null) ?? (isDemoUrl() ? DEMO_LOC : null));
  const [setup, setSetup] = useState(() => !(load('loc', null) || isDemoUrl()));
  const [demo, setDemo] = useState(() => isDemoUrl() || load('demo', false));
  const [tab, setTab] = useState('today');
  const [plan, setPlan] = useState(null);
  const [planError, setPlanError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [share, setShare] = useState(null);

  const { snap, error: snapshotError } = useSnapshot({ loc, demo, enabled: !setup });
  const geo = useGeo(!setup);
  const motion = useMotion();
  const error = planError || snapshotError;

  useEffect(() => {
    document.documentElement.lang = lang;
    save('lang', lang);
  }, [lang]);

  const makePlan = async () => {
    setBusy(true);
    setPlanError(null);
    try {
      setPlan(await getPlan({ ...loc, lang, members: family, demo }));
    } catch (e) {
      setPlanError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const startDemo = () => {
    setFamily(DEMO_FAMILY);
    setLoc(DEMO_LOC);
    setDemo(true);
    setPlan(null);
    setSetup(false);
  };

  const finishSetup = (members, location) => {
    setDemo(false);
    setFamily(members);
    setLoc(location);
    save('family', members);
    save('loc', location);
    setPlan(null);
    setSetup(false);
  };

  const renderTab = () => {
    switch (tab) {
      case 'plans':
        return plan ? (
          <PlanCards plan={plan} lang={lang} onShare={setShare} />
        ) : (
          <button className="btn w-full" disabled={busy} onClick={makePlan}>
            {busy ? t(lang, 'loading') : t(lang, 'getPlan')}
          </button>
        );
      case 'ledger':
        return <Ledger snap={snap} family={family} lang={lang} />;
      case 'room':
        return <RoomCalc snap={snap} lang={lang} />;
      case 'sky':
        return <SkyCheck lang={lang} />;
      default:
        return (
          <>
            <Strip snap={snap} lang={lang} place={placeName(snap)} />
            <Suspense
              fallback={
                <p className="card" role="status">
                  {t(lang, 'loading')}
                </p>
              }
            >
              <MapView snap={snap} here={geo.pos} />
            </Suspense>
            <Live snap={snap} geo={geo} motion={motion} lang={lang} />
          </>
        );
    }
  };

  let content;
  if (setup) {
    content = <Setup init={{ family, loc }} lang={lang} onDemo={startDemo} onDone={finishSetup} />;
  } else if (!snap) {
    content = <p className="card">{t(lang, 'loading')}</p>;
  } else {
    content = renderTab();
  }

  return (
    <div className="max-w-md mx-auto p-4 pb-28 space-y-4">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute bg-white p-2">
        Skip to content
      </a>
      <Header lang={lang} onLang={setLang} />
      {demo && !setup && (
        <p className="card bg-amber-50 text-sm" role="status">
          Demo data – synthetic scenario, not real air quality.
        </p>
      )}
      {error && (
        <p className="card bg-red-50 text-red-800" role="alert">
          {error}
        </p>
      )}
      <main id="main" className="space-y-4">
        {content}
      </main>
      {share && <ShareModal card={share} lang={lang} onClose={() => setShare(null)} />}
      {!setup && (
        <BottomNav tab={tab} lang={lang} onTab={setTab} onSettings={() => setSetup(true)} />
      )}
    </div>
  );
}
