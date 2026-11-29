const STARS = [
  [30, 20],
  [90, 50],
  [170, 15],
  [260, 40],
  [340, 22],
  [140, 70],
  [300, 80],
  [60, 95],
];
const CLOUDS = [
  { cx: 90, cy: 70, rx: 60, ry: 5 },
  { cx: 120, cy: 82, rx: 42, ry: 3.5 },
  { cx: 320, cy: 60, rx: 55, ry: 4.5 },
  { cx: 290, cy: 74, rx: 34, ry: 3 },
];

/** Stars and moon at night, a sun by day, plus the horizon glow and wispy clouds. */
export function SkyBody({ colors, night }) {
  return (
    <>
      {night ? (
        <g fill="#fff">
          {STARS.map(([x, y], i) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r={i % 3 ? 1.1 : 1.8} opacity=".85" />
          ))}
          <circle cx="250" cy="122" r="20" fill={colors.sun} />
          <circle cx="250" cy="122" r="32" fill="#fff" opacity=".12" />
        </g>
      ) : (
        <g>
          <circle cx="250" cy="132" r="42" fill="#fff" opacity=".16" />
          <circle cx="250" cy="132" r="24" fill={colors.sun} opacity=".95" />
        </g>
      )}
      <rect x="0" y="0" width="390" height="345" fill="url(#glow)" />
      <g fill="#fff" opacity={night ? 0.14 : 0.4}>
        {CLOUDS.map((c) => (
          <ellipse key={`${c.cx}-${c.cy}`} {...c} />
        ))}
      </g>
    </>
  );
}
