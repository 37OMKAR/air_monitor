import { useEffect, useState } from 'react';
import { load, save } from './storage.js';
import { BLANK_FAMILY, DEMO_FAMILY, DEMO_LOC, isDemoUrl } from './demo.js';

/**
 * Who the app is for: language, family, location, and whether it is showing demo data.
 * Everything except demo mode is remembered in localStorage; ?demo=1 starts straight in the demo.
 */
export function useProfile() {
  const [lang, setLang] = useState(() => load('lang', 'en'));
  const [family, setFamily] = useState(
    () => load('family', null) ?? (isDemoUrl() ? DEMO_FAMILY : BLANK_FAMILY),
  );
  const [loc, setLoc] = useState(() => load('loc', null) ?? (isDemoUrl() ? DEMO_LOC : null));
  const [setup, setSetup] = useState(() => !(load('loc', null) || isDemoUrl()));
  const [demo, setDemo] = useState(() => isDemoUrl() || load('demo', false));

  useEffect(() => {
    document.documentElement.lang = lang;
    save('lang', lang);
  }, [lang]);

  const startDemo = () => {
    setFamily(DEMO_FAMILY);
    setLoc(DEMO_LOC);
    setDemo(true);
    setSetup(false);
  };

  const finishSetup = (members, location) => {
    setDemo(false);
    setFamily(members);
    setLoc(location);
    save('family', members);
    save('loc', location);
    setSetup(false);
  };

  return {
    lang,
    setLang,
    family,
    loc,
    demo,
    setup,
    openSetup: () => setSetup(true),
    startDemo,
    finishSetup,
  };
}
