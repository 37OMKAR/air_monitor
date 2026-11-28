import React, { useEffect, useRef } from 'react';
import { t, VOICE } from '../i18n.js';
import { speak } from '../hooks.js';
import { pad } from './ui.js';

export function PlanCards({ plan, lang, onShare }) {
  const full = (c) => [c.name, c.headline, ...c.tips.map((x) => `${x.text} ${x.physics}`)].filter(Boolean).join('. ');
  return (
    <div className="space-y-3">
      {plan.note && <p className="card text-sm bg-amber-50">{plan.note}</p>}
      {plan.summary && <p className="card text-lg">{plan.summary}</p>}
      {plan.cards.map((c) => (
        <div key={c.member_id} className="card space-y-2">
          <div className="flex justify-between items-center"><h2 className="text-2xl font-bold">{c.name} <span className="text-base font-normal">({c.age})</span></h2>
            <span className="px-3 py-1 rounded-full text-white text-sm" style={{ background: { low: '#0B7A66', moderate: '#B45309', high: '#C4262B' }[c.risk] }}>{c.risk}</span></div>
          {c.headline && <p className="text-lg font-semibold">{c.headline}</p>}
          {c.numbers.recommended && <p>⏰ {pad(c.numbers.baseline?.startHour ?? 0)} → <b>{pad(c.numbers.recommended.startHour)}</b></p>}
          <ul className="space-y-2">{c.tips.map((x, i) => <li key={i}><p className="text-lg">{x.text}</p><p className="text-sm text-mute">⚛ {x.physics}</p></li>)}</ul>
          <p className="text-xl font-bold text-leaf">{t(lang, 'saved')}: {Math.round(c.numbers.doseSavedUg)} µg ≈ {c.numbers.cigarettesSaved.toFixed(1)} {t(lang, 'cig')}</p>
          <div className="flex gap-2"><button className="btn-ghost flex-1" onClick={() => speak(full(c), VOICE[lang])}>{t(lang, 'listen')}</button><button className="btn flex-1" onClick={() => onShare(c)}>{t(lang, 'share')}</button></div>
        </div>
      ))}
    </div>
  );
}

export function ShareModal({ card, lang, onClose }) {
  const ref = useRef(null);
  useEffect(() => { const k = (e) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
  const send = async () => {
    const { default: html2canvas } = await import('html2canvas');
    const canvas = await html2canvas(ref.current, { scale: 2, backgroundColor: '#ffffff' });
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
    const file = new File([blob], 'saans.png', { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], text: 'Saans – family breath budget' }); return; } catch { /* cancelled */ } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'saans.png'; a.click();
    window.open('https://wa.me/?text=' + encodeURIComponent('Saans – my family breath plan (image saved, attach it)'), '_blank');
  };
  const n = card.numbers;
  return (
    <div role="dialog" aria-modal="true" aria-label="Share card" className="fixed inset-0 bg-black/60 z-[1000] overflow-auto p-4" onClick={onClose}>
      <div className="max-w-sm mx-auto space-y-3" onClick={(e) => e.stopPropagation()}>
        <div ref={ref} className="bg-white rounded-3xl p-5 space-y-2">
          <p className="text-leaf font-bold">Saans · Family Breath Budget</p>
          <h3 className="text-3xl font-bold">{card.name}</h3>
          {n.recommended && <p className="text-xl">⏰ {pad(n.recommended.startHour)}–{pad(n.recommended.endHour)}</p>}
          {card.tips.slice(0, 2).map((x, i) => <p key={i} className="text-lg">• {x.text}</p>)}
          <p className="text-2xl font-bold text-leaf">{Math.round(n.doseSavedUg)} µg ≈ {n.cigarettesSaved.toFixed(1)} {t(lang, 'cig')}</p>
          <p className="text-xs text-mute">PM2.5 dose estimate, not medical advice.</p>
        </div>
        <button className="btn w-full" onClick={send}>{t(lang, 'share')}</button>
        <button className="btn-ghost w-full" onClick={onClose}>✕</button>
      </div>
    </div>
  );
}
