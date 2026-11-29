import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { destination } from '../logic/smoke.js';

export function MapView({ snap, here }) {
  const el = useRef(null);
  useEffect(() => {
    const { lat, lon } = snap.meta;
    const map = L.map(el.current).setView([lat, lon], 6);
    L.tileLayer(
      `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_NOAA20_CorrectedReflectance_TrueColor/default/default/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg`,
      { maxNativeZoom: 9, maxZoom: 11, attribution: 'NASA GIBS' },
    ).addTo(map);
    const up = snap.hours[snap.nowIndex].d850;
    if (up != null) {
      const pts = [[lat, lon]];
      for (let a = up - 30; a <= up + 30; a += 5) pts.push(destination(lat, lon, a, 400));
      L.polygon(pts, { color: '#f97316', weight: 1, fillOpacity: 0.12 }).addTo(map);
    }
    snap.fires.forEach((f) =>
      L.circleMarker([f.lat, f.lon], {
        radius: 3,
        color: '#dc2626',
        weight: 1,
        fillOpacity: 0.8,
      }).addTo(map),
    );
    L.circleMarker(here ? [here.lat, here.lon] : [lat, lon], {
      radius: 8,
      color: '#fff',
      fillColor: '#4F8DF5',
      fillOpacity: 1,
      weight: 3,
    }).addTo(map);
    return () => map.remove();
  }, [snap, here]);
  return (
    <div className="card p-2">
      <div ref={el} className="h-72 rounded-2xl" />
      <p className="text-xs text-mute mt-1 px-2">
        NASA GIBS true colour (latest available) · red dots = VIIRS fires (24 h) · orange wedge =
        upwind ±30°, 400 km
      </p>
    </div>
  );
}
