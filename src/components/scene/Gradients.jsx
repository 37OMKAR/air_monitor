/** Gradients shared by the landscape layers (ids are referenced as url(#...) elsewhere in the scene). */
export function Gradients({ colors, night }) {
  const fade = (id, color, endOpacity) => (
    <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor={color} />
      <stop offset="1" stopColor={color} stopOpacity={endOpacity} />
    </linearGradient>
  );
  return (
    <defs>
      <linearGradient id="mist" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#fff" stopOpacity="0" />
        <stop offset="1" stopColor="#fff" stopOpacity={colors.mist} />
      </linearGradient>
      {fade('far', colors.far, 0.45)}
      {fade('near', colors.near, 0.5)}
      <radialGradient id="glow" cx="0.65" cy="0.45" r="0.42">
        <stop offset="0" stopColor="#fff" stopOpacity={night ? 0.18 : 0.45} />
        <stop offset="1" stopColor="#fff" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="fld" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={colors.field[0]} />
        <stop offset="1" stopColor={colors.field[1]} />
      </linearGradient>
    </defs>
  );
}
