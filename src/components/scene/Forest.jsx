import { Pine } from './Pine.jsx';

const treeAt = (x, y, scale, deep = false) => ({ x, y, scale, deep });

// Pines along the tree line, and three larger ones in the foreground field (`deep` = darker shading).
const TREE_LINE = [
  treeAt(150, 238, 0.28),
  treeAt(175, 244, 0.34),
  treeAt(128, 246, 0.3),
  treeAt(212, 240, 0.26),
  treeAt(236, 246, 0.32),
  treeAt(260, 242, 0.27),
  treeAt(284, 248, 0.34),
  treeAt(320, 243, 0.3),
  treeAt(350, 249, 0.36),
];
const FOREGROUND = [treeAt(72, 262, 0.9, true), treeAt(104, 270, 0.62), treeAt(38, 272, 0.5)];
const DEEP_GREEN = '#0d2a22';

function Trees({ trees, colors, night }) {
  const [light, dark] = colors.forest;
  return trees.map(({ x, y, scale, deep }) => (
    <Pine
      key={`${x}-${y}`}
      x={x}
      y={y}
      scale={scale}
      light={deep ? dark : light}
      dark={deep ? DEEP_GREEN : dark}
      trunk={colors.trunk}
      snow={night}
    />
  ));
}

/** The tree line, the golden field and three foreground pines. */
export function Forest({ colors, night }) {
  return (
    <>
      <path d="M-10 222 Q80 205 160 220 T400 214 V345 H-10Z" fill={colors.forest[1]} />
      <Trees trees={TREE_LINE} colors={colors} night={night} />
      <path d="M-10 250 Q60 232 140 246 T290 250 T400 244 V345 H-10Z" fill="url(#fld)" />
      <Trees trees={FOREGROUND} colors={colors} night={night} />
      <rect x="0" y="120" width="390" height="130" fill="url(#mist)" opacity=".5" />
    </>
  );
}
