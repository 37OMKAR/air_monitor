import { t } from '../i18n.js';
import { TXT, hr12 } from './ui.js';
import { WeatherIcon } from './WeatherIcon.jsx';
import { hourOf, inBestWindow, upcomingHours } from './air.js';

function HourCell({ hour, best, lang }) {
  return (
    <li
      className={`snap-start shrink-0 w-16 rounded-2xl py-2 flex flex-col items-center gap-1 ${best ? 'bg-[#E6F7F2] ring-2 ring-leaf' : ''}`}
    >
      <WeatherIcon level={hour.level} />
      <span className="text-[11px] text-mute">{hr12(hourOf(hour))}</span>
      <span className="font-display text-xl font-medium" style={{ color: TXT[hour.level] }}>
        {Math.round(hour.pm25c ?? 0)}
      </span>
      <span className="sr-only">
        {hour.trapped ? t(lang, 'trapped') : ''}
        {best ? ` ${t(lang, 'best')}` : ''}
      </span>
    </li>
  );
}

/** White bottom sheet: the best window and a sideways-scrolling row of the next 24 hours. */
export function HourSheet({ snap, lang }) {
  const best = snap.best;
  return (
    <section
      aria-label={t(lang, 'next24')}
      className="relative !-mt-14 mx-1 rounded-[32px] bg-white px-4 pt-3 pb-5 shadow-[0_-8px_40px_rgba(63,81,181,0.12)]"
    >
      <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-line" aria-hidden="true" />
      <h2 className="text-center font-display font-semibold">{t(lang, 'next24')}</h2>
      {best && (
        <p className="mt-1 text-center text-sm text-mute">
          {t(lang, 'best')}:{' '}
          <b className="text-leaf">
            {hr12(best.startHour)} – {hr12(best.endHour % 24)}
          </b>
        </p>
      )}
      {/* Safari/VoiceOver drops list semantics once Tailwind removes the bullets, so the role is explicit; and the
          overflow region must be focusable so keyboard users can scroll it (WCAG). */}
      {/* eslint-disable jsx-a11y/no-redundant-roles, jsx-a11y/no-noninteractive-tabindex */}
      <ul
        role="list"
        tabIndex={0}
        aria-label={t(lang, 'next24')}
        className="mt-4 flex gap-1 overflow-x-auto snap-x pb-2 -mx-1 px-1"
      >
        {upcomingHours(snap).map((hour, i) => (
          <HourCell key={hour.time} hour={hour} best={inBestWindow(snap, i)} lang={lang} />
        ))}
      </ul>
      {/* eslint-enable jsx-a11y/no-redundant-roles, jsx-a11y/no-noninteractive-tabindex */}
    </section>
  );
}
