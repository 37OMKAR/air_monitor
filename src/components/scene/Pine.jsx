/** A stylised pine tree, drawn from its trunk base at (x, y). Snow-capped at night. */
export function Pine({ x, y, scale = 1, light, dark, trunk, snow }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <rect x="-2.5" y="0" width="5" height="26" fill={trunk} />
      <path d="M0-92 L22-48 H9 L28-14 H11 L32 22 H-32 L-11-14 H-28 L-9-48 H-22Z" fill={light} />
      <path d="M0-92 L22-48 H9 L28-14 H11 L32 22 H0Z" fill={dark} opacity=".55" />
      {snow && <path d="M0-92 L9-70 L-9-70Z M-9-48 L-22-48 L-14-60Z" fill="#fff" opacity=".85" />}
    </g>
  );
}
