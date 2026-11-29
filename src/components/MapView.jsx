import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { SMOKE_HALF_ANGLE_DEG, SMOKE_MAX_KM, destination } from '../logic/smoke.js';

// NASA GIBS "latest available" true-colour imagery from the NOAA-20 satellite (S-NPP has been retired).
const GIBS_TILES =
  'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_NOAA20_CorrectedReflectance_TrueColor/default/default/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg';
const WEDGE_STEP_DEG = 5;
const INITIAL_ZOOM = 6;

/** The upwind sector as a polygon: the user plus an arc at the maximum distance. */
function upwindWedge(lat, lon, upwindDeg) {
  const points = [[lat, lon]];
  for (
    let a = upwindDeg - SMOKE_HALF_ANGLE_DEG;
    a <= upwindDeg + SMOKE_HALF_ANGLE_DEG;
    a += WEDGE_STEP_DEG
  ) {
    points.push(destination(lat, lon, a, SMOKE_MAX_KM));
  }
  return L.polygon(points, { color: '#f97316', weight: 1, fillOpacity: 0.12 });
}

const fireMarker = (fire) =>
  L.circleMarker([fire.lat, fire.lon], {
    radius: 3,
    color: '#dc2626',
    weight: 1,
    fillOpacity: 0.8,
  });

const youMarker = (position) =>
  L.circleMarker(position, {
    radius: 8,
    color: '#fff',
    fillColor: '#4F8DF5',
    fillOpacity: 1,
    weight: 3,
  });

/** Satellite base map with the upwind wedge, detected fires and the user's position. */
export function MapView({ snap, here }) {
  const container = useRef(null);
  useEffect(() => {
    const { lat, lon } = snap.meta;
    const map = L.map(container.current).setView([lat, lon], INITIAL_ZOOM);
    L.tileLayer(GIBS_TILES, { maxNativeZoom: 9, maxZoom: 11, attribution: 'NASA GIBS' }).addTo(map);
    const upwind = snap.hours[snap.nowIndex].d850;
    if (upwind != null) upwindWedge(lat, lon, upwind).addTo(map);
    snap.fires.forEach((fire) => fireMarker(fire).addTo(map));
    youMarker(here ? [here.lat, here.lon] : [lat, lon]).addTo(map);
    return () => map.remove();
  }, [snap, here]);
  return (
    <div className="card p-2">
      <div ref={container} className="h-72 rounded-2xl" />
      <p className="text-xs text-mute mt-1 px-2">
        NASA GIBS true colour (latest available) · red dots = fires (24 h) · orange wedge = upwind ±
        {SMOKE_HALF_ANGLE_DEG}°, {SMOKE_MAX_KM} km
      </p>
    </div>
  );
}
