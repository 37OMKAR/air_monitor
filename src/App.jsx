import { useState } from 'react';
import { t } from './i18n.js';
import { useGeo, useMotion, usePlan, useSnapshot } from './hooks.js';
import { useProfile } from './useProfile.js';
import { BottomNav, Header } from './components/Chrome.jsx';
import { Setup } from './components/Setup.jsx';
import { ShareModal } from './components/ShareModal.jsx';
import { TabContent } from './components/TabContent.jsx';

function Banner({ tone, role, children }) {
  return (
    <p className={`card ${tone} text-sm`} role={role}>
      {children}
    </p>
  );
}

export default function App() {
  const profile = useProfile();
  const { lang, family, loc, demo, setup } = profile;
  const [tab, setTab] = useState('today');
  const [shared, setShared] = useState(null);

  const { snap, error: snapshotError } = useSnapshot({ loc, demo, enabled: !setup });
  const plan = usePlan({ loc, lang, family, demo });
  const sensors = { geo: useGeo(!setup), motion: useMotion() };
  const error = plan.error || snapshotError;

  const finishSetup = (members, location) => {
    plan.clear();
    profile.finishSetup(members, location);
  };
  const startDemo = () => {
    plan.clear();
    profile.startDemo();
  };

  let content = <p className="card">{t(lang, 'loading')}</p>;
  if (setup) {
    content = <Setup init={{ family, loc }} lang={lang} onDemo={startDemo} onDone={finishSetup} />;
  } else if (snap) {
    const props = { tab, snap, lang, family, plan, sensors, onShare: setShared };
    content = <TabContent {...props} />;
  }

  return (
    <div className="max-w-md mx-auto p-4 pb-28 space-y-4">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute bg-white p-2">
        Skip to content
      </a>
      <Header lang={lang} onLang={profile.setLang} />
      {demo && !setup && (
        <Banner tone="bg-amber-50" role="status">
          Demo data – synthetic scenario, not real air quality.
        </Banner>
      )}
      {error && (
        <Banner tone="bg-red-50 text-red-800" role="alert">
          {error}
        </Banner>
      )}
      <main id="main" className="space-y-4">
        {content}
      </main>
      {shared && <ShareModal card={shared} lang={lang} onClose={() => setShared(null)} />}
      {!setup && <BottomNav tab={tab} lang={lang} onTab={setTab} onSettings={profile.openSetup} />}
    </div>
  );
}
