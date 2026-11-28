import React, { useState } from 'react';
import { t, ACTIVITIES } from '../i18n.js';

export function Setup({ init, lang, onDone, onDemo }) {
  const [fam, setFam] = useState(init.family);
  const [loc, setLoc] = useState(init.loc);
  const upd = (i, k, v) => setFam(fam.map((m, j) => (j === i ? { ...m, [k]: v } : m)));
  const locate = () => navigator.geolocation?.getCurrentPosition((p) => setLoc({ lat: +p.coords.latitude.toFixed(3), lon: +p.coords.longitude.toFixed(3) }), (e) => alert(e.message));
  return (
    <div className="space-y-3">
      <h2 className="text-2xl font-bold">{t(lang, 'family')}</h2>
      {fam.map((m, i) => (
        <div key={m.id} className="card grid grid-cols-2 gap-2">
          <label className="col-span-2">{t(lang, 'name')}<input className="inp" value={m.name} onChange={(e) => upd(i, 'name', e.target.value)} /></label>
          <label>{t(lang, 'age')}<input className="inp" type="number" min="0" max="110" value={m.age} onChange={(e) => upd(i, 'age', +e.target.value)} /></label>
          <label>{t(lang, 'activity')}<select className="inp" value={m.activity} onChange={(e) => upd(i, 'activity', e.target.value)}>{ACTIVITIES.map((a) => <option key={a}>{a}</option>)}</select></label>
          <label>{t(lang, 'startHour')}<input className="inp" type="number" min="0" max="23" value={m.startHour} onChange={(e) => upd(i, 'startHour', +e.target.value)} /></label>
          <label>{t(lang, 'hours')}<input className="inp" type="number" min="1" max="6" value={m.durationH} onChange={(e) => upd(i, 'durationH', +e.target.value)} /></label>
          {fam.length > 1 && <button className="btn-ghost col-span-2" onClick={() => setFam(fam.filter((_, j) => j !== i))}>✕</button>}
        </div>
      ))}
      {fam.length < 8 && <button className="btn-ghost w-full" onClick={() => setFam([...fam, { id: 'm' + Date.now(), name: '', age: 30, activity: 'light', startHour: 7, durationH: 1 }])}>{t(lang, 'add')}</button>}
      <button className="btn-ghost w-full" onClick={locate}>{t(lang, 'locate')}</button>
      <p className="text-sm text-mute" role="status">{loc ? `${loc.lat}, ${loc.lon}` : '—'}</p>
      <button className="btn-ghost w-full" onClick={onDemo}>{t(lang, 'demo')}</button>
      <button className="btn w-full" disabled={!loc || fam.some((m) => !m.name)} onClick={() => onDone(fam, loc)}>{t(lang, 'start')}</button>
    </div>
  );
}
