import { useEffect, useRef, useState } from 'react';
import { modeFromSpeed, cadencePerMin, activityFromCadence } from './logic/sensors.js';
import { getSnapshot } from './api.js';

const REFRESH_MS = 30 * 60 * 1000;

export function useGeo(enabled) {
  const [s, setS] = useState({ pos: null, speed: null, mode: 'unknown', error: null });
  useEffect(() => {
    if (!enabled || !navigator.geolocation) return;
    const id = navigator.geolocation.watchPosition(
      (p) =>
        setS({
          pos: { lat: p.coords.latitude, lon: p.coords.longitude },
          speed: p.coords.speed,
          mode: modeFromSpeed(p.coords.speed),
          error: null,
        }),
      (e) => setS((x) => ({ ...x, error: e.message })),
      { enableHighAccuracy: true, maximumAge: 10000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [enabled]);
  return s;
}

export function useMotion() {
  const [st, setSt] = useState({ on: false, spm: 0, activity: 'rest', error: null });
  const buf = useRef([]);
  const start = async () => {
    try {
      if (
        typeof DeviceMotionEvent?.requestPermission === 'function' &&
        (await DeviceMotionEvent.requestPermission()) !== 'granted'
      )
        throw new Error('Permission denied');
      setSt((x) => ({ ...x, on: true, error: null }));
    } catch (e) {
      setSt((x) => ({ ...x, error: e.message }));
    }
  };
  useEffect(() => {
    if (!st.on) return;
    const h = (e) => {
      const a = e.accelerationIncludingGravity;
      if (!a) return;
      const now = performance.now();
      buf.current.push({ t: now, mag: Math.hypot(a.x, a.y, a.z) });
      buf.current = buf.current.filter((s) => now - s.t < 10000);
    };
    window.addEventListener('devicemotion', h);
    const iv = setInterval(() => {
      if (buf.current.length > 50) {
        const spm = cadencePerMin(buf.current);
        setSt((x) => ({ ...x, spm, activity: activityFromCadence(spm) }));
      }
    }, 2000);
    return () => {
      window.removeEventListener('devicemotion', h);
      clearInterval(iv);
    };
  }, [st.on]);
  return { ...st, start };
}

export function speak(text, lang) {
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang;
  u.rate = 0.9;
  speechSynthesis.speak(u);
}

/**
 * Loads the air-quality snapshot for a location and keeps it fresh: it is re-requested every 30 minutes and
 * whenever the tab becomes visible again. Responses for an older location are ignored, so no reset is needed.
 */
export function useSnapshot({ loc, demo, enabled }) {
  const [fetched, setFetched] = useState(null);
  const [error, setError] = useState(null);
  const [tick, setTick] = useState(0);
  const lat = loc?.lat;
  const lon = loc?.lon;
  const key = loc ? `${lat},${lon},${demo}` : null;

  useEffect(() => {
    const refresh = () => setTick((n) => n + 1);
    const onVisible = () => document.visibilityState === 'visible' && refresh();
    const timer = setInterval(refresh, REFRESH_MS);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  useEffect(() => {
    if (!enabled || !key) return undefined;
    let current = true;
    getSnapshot(lat, lon, demo)
      .then((data) => current && setFetched({ key, data }))
      .catch((e) => current && setError(e.message));
    return () => {
      current = false;
    };
  }, [enabled, key, lat, lon, demo, tick]);

  return { snap: fetched?.key === key ? fetched.data : null, error };
}
