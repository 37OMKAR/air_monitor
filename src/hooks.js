import { useEffect, useRef, useState } from 'react';
import { modeFromSpeed, cadencePerMin, activityFromCadence } from './logic/sensors.js';

export function useGeo(enabled) {
  const [s, setS] = useState({ pos: null, speed: null, mode: 'unknown', error: null });
  useEffect(() => {
    if (!enabled || !navigator.geolocation) return;
    const id = navigator.geolocation.watchPosition(
      (p) => setS({ pos: { lat: p.coords.latitude, lon: p.coords.longitude }, speed: p.coords.speed, mode: modeFromSpeed(p.coords.speed), error: null }),
      (e) => setS((x) => ({ ...x, error: e.message })), { enableHighAccuracy: true, maximumAge: 10000 });
    return () => navigator.geolocation.clearWatch(id);
  }, [enabled]);
  return s;
}

export function useMotion() {
  const [st, setSt] = useState({ on: false, spm: 0, activity: 'rest', error: null });
  const buf = useRef([]);
  const start = async () => {
    try {
      if (typeof DeviceMotionEvent?.requestPermission === 'function' && (await DeviceMotionEvent.requestPermission()) !== 'granted') throw new Error('Permission denied');
      setSt((x) => ({ ...x, on: true, error: null }));
    } catch (e) { setSt((x) => ({ ...x, error: e.message })); }
  };
  useEffect(() => {
    if (!st.on) return;
    const h = (e) => { const a = e.accelerationIncludingGravity; if (!a) return; const now = performance.now(); buf.current.push({ t: now, mag: Math.hypot(a.x, a.y, a.z) }); buf.current = buf.current.filter((s) => now - s.t < 10000); };
    window.addEventListener('devicemotion', h);
    const iv = setInterval(() => { if (buf.current.length > 50) { const spm = cadencePerMin(buf.current); setSt((x) => ({ ...x, spm, activity: activityFromCadence(spm) })); } }, 2000);
    return () => { window.removeEventListener('devicemotion', h); clearInterval(iv); };
  }, [st.on]);
  return { ...st, start };
}

export function speak(text, lang) {
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text); u.lang = lang; u.rate = 0.9; speechSynthesis.speak(u);
}
