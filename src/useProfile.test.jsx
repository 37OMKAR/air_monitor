// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { useProfile } from './useProfile.js';
import { DEMO_FAMILY, DEMO_LOC } from './demo.js';

afterEach(() => {
  cleanup();
  localStorage.clear();
  window.history.pushState({}, '', '/');
});

const members = [{ id: 'x', name: 'Asha', age: 30, activity: 'light', startHour: 7, durationH: 1 }];

describe('useProfile', () => {
  it('starts on the setup screen for a first-time visitor, in English', () => {
    const { result } = renderHook(() => useProfile());
    expect(result.current).toMatchObject({ lang: 'en', setup: true, demo: false, loc: null });
    expect(result.current.family).toHaveLength(1);
    expect(result.current.family[0].name).toBe('');
  });

  it('goes straight to the demo from ?demo=1', () => {
    window.history.pushState({}, '', '/?demo=1');
    const { result } = renderHook(() => useProfile());
    expect(result.current).toMatchObject({
      setup: false,
      demo: true,
      loc: DEMO_LOC,
      family: DEMO_FAMILY,
    });
  });

  it('remembers a finished setup for next time', () => {
    const first = renderHook(() => useProfile());
    act(() => first.result.current.finishSetup(members, { lat: 30.9, lon: 75.85 }));
    expect(first.result.current).toMatchObject({ setup: false, demo: false });
    first.unmount();
    const second = renderHook(() => useProfile());
    expect(second.result.current.setup).toBe(false);
    expect(second.result.current.loc).toEqual({ lat: 30.9, lon: 75.85 });
    expect(second.result.current.family).toEqual(members);
  });

  it('starts the demo from the setup screen', () => {
    const { result } = renderHook(() => useProfile());
    act(() => result.current.startDemo());
    expect(result.current).toMatchObject({ setup: false, demo: true, loc: DEMO_LOC });
  });

  it('reopens the setup screen from settings', () => {
    const { result } = renderHook(() => useProfile());
    act(() => result.current.startDemo());
    act(() => result.current.openSetup());
    expect(result.current.setup).toBe(true);
  });

  it('remembers the language and sets it on the page for screen readers', () => {
    const { result } = renderHook(() => useProfile());
    act(() => result.current.setLang('hi'));
    expect(document.documentElement.lang).toBe('hi');
    expect(JSON.parse(localStorage.getItem('lang'))).toBe('hi');
  });
});
