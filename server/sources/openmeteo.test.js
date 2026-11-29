import { describe, it, expect, vi, afterEach } from 'vitest';
import { fetchOpenMeteo } from './openmeteo.js';
import { failure, jsonResponse, mockFetch } from '../testing/fixtures.js';

afterEach(() => vi.unstubAllGlobals());

describe('fetchOpenMeteo', () => {
  it('requests air quality and weather for the same place, 2 days back and 5 ahead', async () => {
    const fetch = mockFetch(async (url) =>
      jsonResponse(
        url.includes('air-quality')
          ? { hourly: { pm2_5: [1] } }
          : { hourly: { wind_speed_10m: [2] } },
      ),
    );
    const { aq, wx } = await fetchOpenMeteo(30.9, 75.85);
    expect(aq.hourly.pm2_5).toEqual([1]);
    expect(wx.hourly.wind_speed_10m).toEqual([2]);
    const urls = fetch.mock.calls.map(([url]) => url);
    expect(urls).toHaveLength(2);
    for (const url of urls) {
      expect(url).toContain('latitude=30.9&longitude=75.85');
      expect(url).toContain('past_days=2');
      expect(url).toContain('forecast_days=5');
    }
    const weatherUrl = urls.find((u) => u.startsWith('https://api.open-meteo.com'));
    expect(weatherUrl).toContain('boundary_layer_height');
    expect(weatherUrl).toContain('wind_speed_850hPa');
    expect(urls.find((u) => u.includes('air-quality'))).toContain('pm2_5,pm10,nitrogen_dioxide');
  });

  it('fails with the host and status when a service is down', async () => {
    mockFetch(async () => failure(502));
    await expect(fetchOpenMeteo(1, 1)).rejects.toThrow(/open-meteo\.com → HTTP 502/);
  });
});
