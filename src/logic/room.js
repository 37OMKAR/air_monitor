function denom(ach, cadr, volume) {
  if (!(volume > 0)) throw new Error('Room volume must be > 0');
  if (ach < 0 || cadr < 0) throw new Error('ACH and CADR must be ≥ 0');
  return ach + 0.3 + cadr / volume;
}

/** a = air changes per hour, CADR in m³/h, V in m³. I/O = 0.9a / (a + 0.3 + CADR/V) */
export function indoorOutdoorRatio({ ach, cadr = 0, volume }) {
  return (0.9 * ach) / denom(ach, cadr, volume);
}

/** Time to clean = 3 / (a + 0.3 + CADR/V) hours */
export function timeToCleanHours({ ach, cadr = 0, volume }) {
  return 3 / denom(ach, cadr, volume);
}

export function roomEstimate({ ach, cadr = 0, volume, outdoorPm25 = null }) {
  const io = indoorOutdoorRatio({ ach, cadr, volume });
  const hours = timeToCleanHours({ ach, cadr, volume });
  return {
    io,
    timeToCleanHours: hours,
    timeToCleanMinutes: hours * 60,
    indoorPm25: outdoorPm25 == null ? null : outdoorPm25 * io,
  };
}
