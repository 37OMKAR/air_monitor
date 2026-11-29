import { Suspense, lazy } from 'react';
import { t } from '../i18n.js';
import { Ledger } from './Ledger.jsx';
import { Live } from './Live.jsx';
import { PlanCards } from './Plans.jsx';
import { RoomCalc } from './RoomCalc.jsx';
import { SkyCheck } from './SkyCheck.jsx';
import { Strip } from './Strip.jsx';

// Leaflet is large, so the map loads only when the Today tab is shown.
const MapView = lazy(() => import('./MapView.jsx').then((m) => ({ default: m.MapView })));

const placeName = (snap) =>
  snap.meta.demo ? 'Delhi (demo)' : `${snap.meta.lat.toFixed(2)}, ${snap.meta.lon.toFixed(2)}`;

function Today({ snap, lang, geo, motion }) {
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

function Plans({ plan, lang, onShare }) {
  if (plan.plan) return <PlanCards plan={plan.plan} lang={lang} onShare={onShare} />;
  return (
    <button className="btn w-full" disabled={plan.busy} onClick={plan.request}>
      {plan.busy ? t(lang, 'loading') : t(lang, 'getPlan')}
    </button>
  );
}

/** The body of the app for the selected tab. `plan` is the usePlan() state; `sensors` are geolocation and motion. */
export function TabContent({ tab, snap, lang, family, plan, onShare, sensors }) {
  switch (tab) {
    case 'plans':
      return <Plans plan={plan} lang={lang} onShare={onShare} />;
    case 'ledger':
      return <Ledger snap={snap} family={family} lang={lang} />;
    case 'room':
      return <RoomCalc snap={snap} lang={lang} />;
    case 'sky':
      return <SkyCheck lang={lang} />;
    default:
      return <Today snap={snap} lang={lang} geo={sensors.geo} motion={sensors.motion} />;
  }
}
