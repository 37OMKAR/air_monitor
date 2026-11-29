const COORD_DECIMALS = 3; // ~100 m, plenty for city-scale air quality

/** Asks the browser for the current position; resolves to { lat, lon } or rejects with a readable Error. */
export function currentLocation() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Location is not available on this device'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        resolve({
          lat: Number(coords.latitude.toFixed(COORD_DECIMALS)),
          lon: Number(coords.longitude.toFixed(COORD_DECIMALS)),
        }),
      (error) => reject(new Error(error.message)),
    );
  });
}
