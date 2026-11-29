// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { speak, useGeo, useMotion, usePlan, useSnapshot } from './hooks.js';
import * as api from './api.js';

vi.mock('./api.js');

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

const place = { lat: 30.9, lon: 75.85 };

describe('useSnapshot', () => {
  it('loads the snapshot for the location', async () => {
    api.getSnapshot.mockResolvedValue({ id: 'ludhiana' });
    const { result } = renderHook(() => useSnapshot({ loc: place, demo: false, enabled: true }));
    expect(result.current.snap).toBeNull();
    await waitFor(() => expect(result.current.snap).toEqual({ id: 'ludhiana' }));
    expect(api.getSnapshot).toHaveBeenCalledWith(30.9, 75.85, false);
  });

  it('does nothing while disabled or without a location', () => {
    renderHook(() => useSnapshot({ loc: place, demo: false, enabled: false }));
    renderHook(() => useSnapshot({ loc: null, demo: false, enabled: true }));
    expect(api.getSnapshot).not.toHaveBeenCalled();
  });

  it('reports a failure', async () => {
    api.getSnapshot.mockRejectedValue(new Error('open-meteo.com → HTTP 502'));
    const { result } = renderHook(() => useSnapshot({ loc: place, demo: false, enabled: true }));
    await waitFor(() => expect(result.current.error).toMatch(/502/));
    expect(result.current.snap).toBeNull();
  });

  it('shows nothing, not stale data, when the location changes', async () => {
    api.getSnapshot.mockImplementation(async (lat) => ({ lat }));
    const { result, rerender } = renderHook(
      ({ loc }) => useSnapshot({ loc, demo: false, enabled: true }),
      {
        initialProps: { loc: place },
      },
    );
    await waitFor(() => expect(result.current.snap).toEqual({ lat: 30.9 }));
    api.getSnapshot.mockImplementation(() => new Promise(() => {})); // never answers
    rerender({ loc: { lat: 12, lon: 77 } });
    expect(result.current.snap).toBeNull();
  });

  it('ignores a late answer for a place the user has already left', async () => {
    let resolveFirst;
    api.getSnapshot
      .mockImplementationOnce(() => new Promise((r) => (resolveFirst = r)))
      .mockResolvedValueOnce({ lat: 12 });
    const { result, rerender } = renderHook(
      ({ loc }) => useSnapshot({ loc, demo: false, enabled: true }),
      {
        initialProps: { loc: place },
      },
    );
    rerender({ loc: { lat: 12, lon: 77 } });
    await waitFor(() => expect(result.current.snap).toEqual({ lat: 12 }));
    await act(async () => resolveFirst({ lat: 30.9 }));
    expect(result.current.snap).toEqual({ lat: 12 });
  });

  it('refreshes every 30 minutes', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    api.getSnapshot.mockResolvedValue({ n: 1 });
    renderHook(() => useSnapshot({ loc: place, demo: false, enabled: true }));
    await waitFor(() => expect(api.getSnapshot).toHaveBeenCalledTimes(1));
    await act(async () => vi.advanceTimersByTime(30 * 60 * 1000 + 100));
    await waitFor(() => expect(api.getSnapshot).toHaveBeenCalledTimes(2));
  });

  it('refreshes when the tab becomes visible again', async () => {
    api.getSnapshot.mockResolvedValue({ n: 1 });
    renderHook(() => useSnapshot({ loc: place, demo: false, enabled: true }));
    await waitFor(() => expect(api.getSnapshot).toHaveBeenCalledTimes(1));
    await act(async () => document.dispatchEvent(new Event('visibilitychange')));
    await waitFor(() => expect(api.getSnapshot).toHaveBeenCalledTimes(2));
  });
});

describe('usePlan', () => {
  const args = { loc: place, lang: 'hi', family: [{ id: 'a' }], demo: true };

  it('requests a plan with the location, language, family and demo flag', async () => {
    api.getPlan.mockResolvedValue({ cards: [1] });
    const { result } = renderHook(() => usePlan(args));
    await act(async () => result.current.request());
    expect(api.getPlan).toHaveBeenCalledWith({
      lat: 30.9,
      lon: 75.85,
      lang: 'hi',
      members: [{ id: 'a' }],
      demo: true,
    });
    expect(result.current.plan).toEqual({ cards: [1] });
    expect(result.current.busy).toBe(false);
  });

  it('is busy while waiting, and reports errors', async () => {
    let reject;
    api.getPlan.mockImplementation(() => new Promise((_, r) => (reject = r)));
    const { result } = renderHook(() => usePlan(args));
    let pending;
    act(() => {
      pending = result.current.request();
    });
    expect(result.current.busy).toBe(true);
    await act(async () => {
      reject(new Error('Invalid lat/lon/members'));
      await pending;
    });
    expect(result.current.error).toBe('Invalid lat/lon/members');
    expect(result.current.busy).toBe(false);
  });

  it('can clear the plan', async () => {
    api.getPlan.mockResolvedValue({ cards: [] });
    const { result } = renderHook(() => usePlan(args));
    await act(async () => result.current.request());
    act(() => result.current.clear());
    expect(result.current.plan).toBeNull();
  });
});

describe('useGeo', () => {
  const fakeGeolocation = () => {
    const geo = { watchPosition: vi.fn(() => 7), clearWatch: vi.fn() };
    Object.defineProperty(navigator, 'geolocation', { value: geo, configurable: true });
    return geo;
  };

  it('reports position, speed and travel mode as the device moves', () => {
    const geo = fakeGeolocation();
    const { result } = renderHook(() => useGeo(true));
    const [onPosition] = geo.watchPosition.mock.calls[0];
    act(() => onPosition({ coords: { latitude: 1, longitude: 2, speed: 1.5 } }));
    expect(result.current).toMatchObject({
      pos: { lat: 1, lon: 2 },
      speed: 1.5,
      mode: 'walking',
      error: null,
    });
  });

  it('reports a location error', () => {
    const geo = fakeGeolocation();
    const { result } = renderHook(() => useGeo(true));
    act(() => geo.watchPosition.mock.calls[0][1]({ message: 'User denied Geolocation' }));
    expect(result.current.error).toBe('User denied Geolocation');
  });

  it('stops watching on unmount and does not start while disabled', () => {
    const geo = fakeGeolocation();
    renderHook(() => useGeo(false));
    expect(geo.watchPosition).not.toHaveBeenCalled();
    const { unmount } = renderHook(() => useGeo(true));
    unmount();
    expect(geo.clearWatch).toHaveBeenCalledWith(7);
  });
});

describe('useMotion', () => {
  const stride = (hz, seconds) => {
    const samples = [];
    for (let i = 0; i < seconds * 50; i++) {
      const t = (i / 50) * 1000;
      samples.push({ t, mag: 9.81 + 3 * Math.sin(2 * Math.PI * hz * (t / 1000)) });
    }
    return samples;
  };

  beforeEach(() => {
    vi.useFakeTimers();
  });

  it('starts off, and turns on when started', async () => {
    const { result } = renderHook(() => useMotion());
    expect(result.current.on).toBe(false);
    await act(async () => result.current.start());
    expect(result.current.on).toBe(true);
  });

  it('asks iOS for permission and reports a refusal', async () => {
    vi.stubGlobal('DeviceMotionEvent', { requestPermission: vi.fn(async () => 'denied') });
    const { result } = renderHook(() => useMotion());
    await act(async () => result.current.start());
    expect(result.current.on).toBe(false);
    expect(result.current.error).toBe('Permission denied');
  });

  it('turns accelerometer steps into cadence and an activity level', async () => {
    const { result } = renderHook(() => useMotion());
    await act(async () => result.current.start());
    let clock = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => clock);
    for (const sample of stride(2, 10)) {
      clock = sample.t;
      const event = new Event('devicemotion');
      event.accelerationIncludingGravity = { x: 0, y: 0, z: sample.mag };
      window.dispatchEvent(event);
    }
    await act(async () => vi.advanceTimersByTime(2100));
    expect(result.current.spm).toBeGreaterThan(100);
    expect(result.current.activity).toBe('moderate');
  });

  it('ignores motion events without acceleration data', async () => {
    const { result } = renderHook(() => useMotion());
    await act(async () => result.current.start());
    window.dispatchEvent(new Event('devicemotion'));
    await act(async () => vi.advanceTimersByTime(2100));
    expect(result.current.spm).toBe(0);
  });
});

describe('speak', () => {
  it('reads text aloud in the given language, cancelling anything already speaking', () => {
    const speech = { cancel: vi.fn(), speak: vi.fn() };
    vi.stubGlobal('speechSynthesis', speech);
    vi.stubGlobal(
      'SpeechSynthesisUtterance',
      class {
        constructor(text) {
          this.text = text;
        }
      },
    );
    speak('hello', 'hi-IN');
    expect(speech.cancel).toHaveBeenCalled();
    expect(speech.speak.mock.calls[0][0]).toMatchObject({ text: 'hello', lang: 'hi-IN' });
  });

  it('does nothing where speech is unsupported', () => {
    delete window.speechSynthesis;
    expect(() => speak('hello', 'en-IN')).not.toThrow();
  });
});
