import React from 'react';
import { t, LANGS } from '../i18n.js';

export const TABS = ['today', 'plans', 'room', 'ledger', 'sky'];

export function Header({ lang, onLang }) {
  return (
    <header className="flex items-center justify-between">
      <h1 className="text-3xl font-semibold text-ink leading-tight font-display tracking-tight">
        Saans<span className="block text-sm font-medium">Family Breath Budget</span>
      </h1>
      <select
        aria-label="Language"
        className="pill"
        value={lang}
        onChange={(e) => onLang(e.target.value)}
      >
        {Object.entries(LANGS).map(([code, name]) => (
          <option key={code} value={code}>
            {name}
          </option>
        ))}
      </select>
    </header>
  );
}

export function BottomNav({ tab, lang, onTab, onSettings }) {
  const active = 'text-ink border-t-4 border-clay';
  return (
    <nav
      aria-label="Sections"
      className="fixed bottom-0 inset-x-0 z-[999] grid grid-cols-6 border-t border-line bg-white/90 backdrop-blur pb-[env(safe-area-inset-bottom)]"
    >
      {TABS.map((id) => (
        <button
          key={id}
          aria-current={tab === id ? 'page' : undefined}
          onClick={() => onTab(id)}
          className={`py-4 text-xs font-semibold ${tab === id ? active : 'text-mute'}`}
        >
          {t(lang, id)}
        </button>
      ))}
      <button aria-label="Family settings" onClick={onSettings} className="py-4 text-sm text-mute">
        ⚙
      </button>
    </nav>
  );
}
