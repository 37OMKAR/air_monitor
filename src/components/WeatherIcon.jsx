const CLOUD = '#CBD3EA';
const SUN = '#FFC53D';

/** Small status icon for an hour: smog (red), part-cloud (amber) or sun (green). Decorative. */
export function WeatherIcon({ level }) {
  const svg = (children) => (
    <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
      {children}
    </svg>
  );
  if (level === 'red') {
    return svg(
      <>
        <path d="M8 17a5 5 0 0 1 1-9.9 6 6 0 0 1 11.5 1.6A4.2 4.2 0 0 1 21 17Z" fill="#B7BED6" />
        <path d="M7 21h16M10 25h12" stroke="#E5484D" strokeWidth="2.2" strokeLinecap="round" />
      </>,
    );
  }
  if (level === 'amber') {
    return svg(
      <>
        <circle cx="11" cy="11" r="5.5" fill={SUN} />
        <path d="M10 24a5 5 0 0 1 .5-9.9A6 6 0 0 1 22 16a4 4 0 0 1-1 8Z" fill={CLOUD} />
      </>,
    );
  }
  return svg(
    <>
      <circle cx="15" cy="15" r="6" fill={SUN} />
      <g stroke={SUN} strokeWidth="2" strokeLinecap="round">
        {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
          <line key={a} x1="15" y1="4" x2="15" y2="6.5" transform={`rotate(${a} 15 15)`} />
        ))}
      </g>
    </>,
  );
}
