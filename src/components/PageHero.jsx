import React from 'react';
import { SKY } from './Scene.jsx';

/** Compact sky banner that gives every page the same look as the Today hero. */
export function PageHero({ title, subtitle, big, unit, tone = 'clean' }) {
  const g = SKY[tone];
  return (
    <section
      className="relative overflow-hidden rounded-[32px] text-white p-5 shadow-[0_16px_40px_rgba(63,81,181,0.22)]"
      style={{ background: `linear-gradient(180deg, ${g[0]} 0%, ${g[1]} 60%, ${g[2]} 100%)` }}
    >
      <svg
        viewBox="0 0 390 120"
        preserveAspectRatio="xMidYMax slice"
        className="absolute inset-x-0 bottom-0 w-full h-24"
        aria-hidden="true"
      >
        <path
          d="M-10 90 L50 40 L95 70 L150 18 L215 80 L270 46 L330 82 L400 40 V120 H-10Z"
          fill="#fff"
          opacity=".22"
        />
        <path
          d="M-10 110 L70 70 L140 100 L220 62 L300 104 L400 78 V120 H-10Z"
          fill="#fff"
          opacity=".28"
        />
      </svg>
      <div className="relative flex items-end justify-between gap-3 min-h-[7rem]">
        <div>
          <h2 className="font-display text-3xl font-semibold leading-tight">{title}</h2>
          {subtitle && <p className="mt-1 max-w-[14rem] text-sm opacity-95">{subtitle}</p>}
        </div>
        {big != null && (
          <p className="text-right">
            <span className="font-display font-extralight text-7xl leading-none">{big}</span>
            {unit && <span className="block text-xs opacity-90">{unit}</span>}
          </p>
        )}
      </div>
    </section>
  );
}
