import { useEffect, useRef, useState } from 'react';
import { modeFromSpeed, cadencePerMin, activityFromCadence } from './logic/sensors.js';
import { getPlan, getSnapshot } from './api.js';

const REFRESH_MS = 30 * 60 * 1000;
const MOTION_WINDOW_MS = 10_000; // step cadence is measured over the last 10 s of accelerometer samples
const MIN_MOTION_SAMPLES = 50;
const MOTION_UPDATE_MS = 2000;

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
      buf.current = buf.current.filter((s) => now - s.t < MOTION_WINDOW_MS);
    };
    window.addEventListener('devicemotion', h);
    const iv = setInterval(() => {
      if (buf.current.length > MIN_MOTION_SAMPLES) {
        const spm = cadencePerMin(buf.current);
        setSt((x) => ({ ...x, spm, activity: activityFromCadence(spm) }));
      }
    }, MOTION_UPDATE_MS);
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

/** Asks the server for today's plan cards. The plan is cleared whenever the family or location changes. */
export function usePlan({ loc, lang, family, demo }) {
  const [plan, setPlan] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const request = async () => {
    setBusy(true);
    setError(null);
    try {
      setPlan(await getPlan({ ...loc, lang, members: family, demo }));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return { plan, busy, error, request, clear: () => setPlan(null) };
}
