import React, { useEffect, useRef } from 'react';
import { t, VOICE } from '../i18n.js';
import { speak } from '../hooks.js';
import { pad } from './ui.js';
import { PageHero } from './PageHero.jsx';
import { SKY } from './Scene.jsx';

const RISK = { low: '#0B7A66', moderate: '#B45309', high: '#C4262B' };

export function PlanCards({ plan, lang, onShare }) {
  const full = (c) =>
    [c.name, c.headline, ...c.tips.map((x) => `${x.text} ${x.physics}`)].filter(Boolean).join('. ');
  const totalCig = plan.cards.reduce((a, c) => a + c.numbers.cigarettesSaved, 0);
  return (
    <div className="space-y-4">
      <PageHero
        title={t(lang, 'plans')}
        subtitle={plan.summary || t(lang, 'plansSub')}
        big={totalCig.toFixed(1)}
        unit={`${t(lang, 'cig')} · ${t(lang, 'saved')}`}
      />
      {plan.note && (
        <p className="card !bg-[#FFF3EA] text-sm" role="status">
          {plan.note}
        </p>
      )}
      {plan.cards.map((c) => (
        <article key={c.member_id} className="card !p-0 overflow-hidden">
          <div className="flex items-center gap-3 p-4">
            <div
              className="grid h-14 w-14 shrink-0 place-items-center rounded-full font-display text-2xl font-semibold text-white"
              style={{ background: RISK[c.risk] }}
              aria-hidden="true"
            >
              {c.name.slice(0, 1).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="font-display text-2xl font-semibold leading-tight truncate">
                {c.name}
              </h2>
              <p className="mt-0.5 text-sm text-mute">
                {c.age} ·{' '}
                <span className="chip" style={{ background: RISK[c.risk] }}>
                  {c.risk}
                </span>
              </p>
            </div>
            <p className="text-right">
              <span className="font-display font-extralight text-5xl leading-none text-leaf">
                {c.numbers.cigarettesSaved.toFixed(1)}
              </span>
              <span className="block text-xs text-mute">{t(lang, 'cig')}</span>
            </p>
          </div>
          {c.numbers.recommended && (
            <div
              className="mx-4 mb-3 flex items-center justify-between rounded-2xl bg-paper px-4 py-3"
              aria-label={`${pad(c.numbers.baseline?.startHour ?? 0)} to ${pad(c.numbers.recommended.startHour)}`}
            >
              <span className="font-display text-xl text-mute line-through decoration-2">
                {pad(c.numbers.baseline?.startHour ?? 0)}
              </span>
              <svg width="28" height="14" viewBox="0 0 28 14" aria-hidden="true">
                <path
                  d="M1 7h24M19 1l6 6-6 6"
                  stroke="#1B2559"
                  strokeWidth="2"
                  fill="none"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span className="font-display text-2xl font-semibold text-leaf">
                {pad(c.numbers.recommended.startHour)}
              </span>
            </div>
          )}
          {c.headline && <p className="px-4 pb-1 text-lg font-semibold">{c.headline}</p>}
          <ul className="space-y-3 px-4 pb-3">
            {c.tips.map((x, i) => (
              <li key={i} className="flex gap-3">
                <span
                  className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-clay"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-base leading-snug">{x.text}</p>
                  <p className="mt-0.5 text-sm text-mute">{x.physics}</p>
                </div>
              </li>
            ))}
          </ul>
          <p className="px-4 pb-3 text-sm text-mute">
            {t(lang, 'saved')}: <b className="text-ink">{Math.round(c.numbers.doseSavedUg)} µg</b>
          </p>
          <div className="flex gap-2 border-t border-line p-3">
            <button className="btn-ghost flex-1" onClick={() => speak(full(c), VOICE[lang])}>
              {t(lang, 'listen')}
            </button>
            <button className="btn flex-1" onClick={() => onShare(c)}>
              {t(lang, 'share')}
            </button>
          </div>
        </article>
      ))}
    </div>
  );
}

export function ShareModal({ card, lang, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  const send = async () => {
    const { default: html2canvas } = await import('html2canvas');
    const canvas = await html2canvas(ref.current, { scale: 2, backgroundColor: null });
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
    const file = new File([blob], 'saans.png', { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], text: 'Saans – family breath budget' });
        return;
      } catch {
        /* cancelled */
      }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'saans.png';
    a.click();
    window.open(
      'https://wa.me/?text=' +
        encodeURIComponent('Saans – my family breath plan (image saved, attach it)'),
      '_blank',
    );
  };
  const n = card.numbers,
    g = SKY.clean;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Share card"
      className="fixed inset-0 z-[1000] overflow-auto bg-ink/70 p-4"
      onClick={onClose}
    >
      <div className="mx-auto max-w-sm space-y-3" onClick={(e) => e.stopPropagation()}>
        <div ref={ref} className="overflow-hidden rounded-[32px] bg-white">
          <div
            className="relative p-6 text-white"
            style={{ background: `linear-gradient(180deg, ${g[0]}, ${g[1]} 65%, ${g[2]})` }}
          >
            <p className="text-sm font-semibold tracking-wide opacity-95">
              Saans · Family Breath Budget
            </p>
            <h3 className="mt-3 font-display text-4xl font-semibold">{card.name}</h3>
            <p className="mt-4">
              <span className="font-display font-extralight text-8xl leading-none">
                {n.cigarettesSaved.toFixed(1)}
              </span>
            </p>
            <p className="text-base opacity-95">
              {t(lang, 'cig')} · {t(lang, 'saved')}
            </p>
          </div>
          <div className="space-y-2 p-5 text-ink">
            {n.recommended && (
              <p className="font-display text-xl font-semibold">
                ⏰ {pad(n.recommended.startHour)} – {pad(n.recommended.endHour)}
              </p>
            )}
            {card.tips.slice(0, 2).map((x, i) => (
              <p key={i} className="leading-snug">
                • {x.text}
              </p>
            ))}
            <p className="font-display text-lg font-semibold text-leaf">
              {Math.round(n.doseSavedUg)} µg
            </p>
            <p className="text-xs text-mute">PM2.5 dose estimate, not medical advice.</p>
          </div>
        </div>
        <button className="btn w-full" onClick={send}>
          {t(lang, 'share')}
        </button>
        <button className="btn-ghost w-full !bg-white" onClick={onClose} aria-label="Close">
          ✕
        </button>
      </div>
    </div>
  );
}
