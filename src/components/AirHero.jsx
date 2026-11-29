import { t } from '../i18n.js';
import { SKY, Scene } from './Scene.jsx';
import { cigarettesPerHour, roundOrDash, skyMode } from './air.js';

const PIN_PATH =
  'M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5Z';

function Stat({ label, value }) {
  return (
    <div>
      <dd className="font-display text-xl font-medium">{value}</dd>
      <dt className="text-[11px] uppercase tracking-wider opacity-90">{label}</dt>
    </div>
  );
}

/** The sky card: the PM2.5 reading, what an hour outside costs, and humidity/wind/ventilation. */
export function AirHero({ now, lang, place }) {
  const mode = skyMode(now);
  const [top, middle, bottom] = SKY[mode];
  const cigarettes = cigarettesPerHour(now);
  return (
    <section
      aria-label="Air right now"
      className="relative overflow-hidden rounded-[36px] text-white min-h-[35rem] shadow-[0_20px_50px_rgba(63,81,181,0.25)]"
      style={{ background: `linear-gradient(180deg, ${top} 0%, ${middle} 55%, ${bottom} 100%)` }}
    >
      <Scene mode={mode} />
      <div className="relative p-5 flex justify-between">
        <div>
          <p className="flex items-center gap-1 text-sm font-medium opacity-95">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d={PIN_PATH} />
            </svg>
            {place}
          </p>
          <p className="mt-2 font-display font-extralight leading-[0.9] text-[8.5rem] drop-shadow-[0_2px_12px_rgba(0,0,0,0.12)]">
            {Math.round(now.pm25c ?? 0)}
          </p>
          <p className="text-sm opacity-90 -mt-1">µg/m³ PM2.5</p>
          {cigarettes != null && (
            <p className="mt-3 max-w-[11rem] text-base leading-snug">
              {t(lang, 'hourEq')}{' '}
              <b>
                {cigarettes.toFixed(1)} {t(lang, 'cig')}
              </b>
            </p>
          )}
        </div>
        <p className="[writing-mode:vertical-rl] rotate-180 self-start mt-14 text-lg font-medium tracking-wide">
          {now.trapped ? t(lang, 'trapped') : t(lang, 'now')}
        </p>
      </div>
      <dl className="absolute inset-x-4 bottom-20 grid grid-cols-3 rounded-2xl border border-white/50 bg-white/20 backdrop-blur-md py-3 text-center">
        <Stat label={t(lang, 'humidity')} value={roundOrDash(now.rh, '%')} />
        <Stat label={t(lang, 'wind')} value={roundOrDash(now.wind, ' km/h')} />
        <Stat label={t(lang, 'vent')} value={roundOrDash(now.vi)} />
      </dl>
    </section>
  );
}
