import { getOk } from '../http.js';

// Hourly air quality and weather for 2 days back and 5 days ahead, in the location's own time zone.
export async function fetchOpenMeteo(lat, lon) {
  const base = `latitude=${lat}&longitude=${lon}&timezone=auto&past_days=2&forecast_days=5`;
  const [aq, wx] = await Promise.all([
    getOk(
      `https://air-quality-api.open-meteo.com/v1/air-quality?${base}&hourly=pm2_5,pm10,nitrogen_dioxide`,
    ).then((r) => r.json()),
    getOk(
      `https://api.open-meteo.com/v1/forecast?${base}&wind_speed_unit=kmh&hourly=boundary_layer_height,wind_speed_10m,wind_direction_10m,wind_speed_850hPa,wind_direction_850hPa,relative_humidity_2m`,
    ).then((r) => r.json()),
  ]);
  return { aq, wx };
}
