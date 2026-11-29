import { Forest } from './scene/Forest.jsx';
import { Gradients } from './scene/Gradients.jsx';
import { Mountains } from './scene/Mountains.jsx';
import { LANDSCAPE } from './scene/palettes.js';
import { SkyBody } from './scene/SkyBody.jsx';

export { SKY } from './scene/palettes.js';

/** Decorative landscape for the hero. `mode` is clean, hazy, smog or night. Hidden from assistive tech. */
export function Scene({ mode }) {
  const colors = LANDSCAPE[mode];
  const night = mode === 'night';
  return (
    <svg
      viewBox="0 0 390 345"
      preserveAspectRatio="xMidYMax slice"
      className="absolute inset-x-0 bottom-0 w-full h-[80%]"
      aria-hidden="true"
    >
      <Gradients colors={colors} night={night} />
      <SkyBody colors={colors} night={night} />
      <Mountains colors={colors} night={night} />
      <Forest colors={colors} night={night} />
    </svg>
  );
}
