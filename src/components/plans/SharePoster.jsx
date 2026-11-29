import { t } from '../../i18n.js';
import { pad } from '../ui.js';
import { SKY } from '../Scene.jsx';

/** The picture that gets shared: name, cigarettes saved, the better time and two tips. */
export function SharePoster({ card, lang, ref }) {
  const numbers = card.numbers;
  const [top, middle, bottom] = SKY.clean;
  return (
    <div ref={ref} className="overflow-hidden rounded-[32px] bg-white">
      <div
        className="relative p-6 text-white"
        style={{ background: `linear-gradient(180deg, ${top}, ${middle} 65%, ${bottom})` }}
      >
        <p className="text-sm font-semibold tracking-wide opacity-95">
          Saans · Family Breath Budget
        </p>
        <h3 className="mt-3 font-display text-4xl font-semibold">{card.name}</h3>
        <p className="mt-4">
          <span className="font-display font-extralight text-8xl leading-none">
            {numbers.cigarettesSaved.toFixed(1)}
          </span>
        </p>
        <p className="text-base opacity-95">
          {t(lang, 'cig')} · {t(lang, 'saved')}
        </p>
      </div>
      <div className="space-y-2 p-5 text-ink">
        {numbers.recommended && (
          <p className="font-display text-xl font-semibold">
            ⏰ {pad(numbers.recommended.startHour)} – {pad(numbers.recommended.endHour)}
          </p>
        )}
        {card.tips.slice(0, 2).map((tip) => (
          <p key={tip.text} className="leading-snug">
            • {tip.text}
          </p>
        ))}
        <p className="font-display text-lg font-semibold text-leaf">
          {Math.round(numbers.doseSavedUg)} µg
        </p>
        <p className="text-xs text-mute">PM2.5 dose estimate, not medical advice.</p>
      </div>
    </div>
  );
}
