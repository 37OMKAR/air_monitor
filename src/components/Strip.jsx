import { AirHero } from './AirHero.jsx';
import { AirTrend } from './AirTrend.jsx';
import { HourSheet } from './HourSheet.jsx';
import { SmokeAlert } from './SmokeAlert.jsx';

/** The Today screen: sky hero, hourly sheet, trend chart and smoke alert. */
export function Strip({ snap, lang, place }) {
  return (
    <>
      <AirHero now={snap.hours[snap.nowIndex]} lang={lang} place={place} />
      <HourSheet snap={snap} lang={lang} />
      <AirTrend snap={snap} lang={lang} />
      <SmokeAlert smoke={snap.smoke} lang={lang} />
    </>
  );
}
