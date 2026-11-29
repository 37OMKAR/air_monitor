import { t, VOICE } from '../../i18n.js';
import { speak } from '../../hooks.js';
import { pad } from '../ui.js';
import { RISK_COLORS } from './riskColors.js';

/** What the read-aloud button says: name, headline, then each tip with its physics reason. */
const spokenText = (card) =>
  [card.name, card.headline, ...card.tips.map((tip) => `${tip.text} ${tip.physics}`)]
    .filter(Boolean)
    .join('. ');

function CardHeader({ card, lang }) {
  const color = RISK_COLORS[card.risk];
  return (
    <div className="flex items-center gap-3 p-4">
      <div
        className="grid h-14 w-14 shrink-0 place-items-center rounded-full font-display text-2xl font-semibold text-white"
        style={{ background: color }}
        aria-hidden="true"
      >
        {card.name.slice(0, 1).toUpperCase()}
      </div>
      <div className="flex-1 min-w-0">
        <h2 className="font-display text-2xl font-semibold leading-tight truncate">{card.name}</h2>
        <p className="mt-0.5 text-sm text-mute">
          {card.age} ·{' '}
          <span className="chip" style={{ background: color }}>
            {card.risk}
          </span>
        </p>
      </div>
      <p className="text-right">
        <span className="font-display font-extralight text-5xl leading-none text-leaf">
          {card.numbers.cigarettesSaved.toFixed(1)}
        </span>
        <span className="block text-xs text-mute">{t(lang, 'cig')}</span>
      </p>
    </div>
  );
}

/** "07:00 -> 14:00": the usual time struck through, then the recommended one. */
function TimeShift({ numbers }) {
  const usual = pad(numbers.baseline?.startHour ?? 0);
  const better = pad(numbers.recommended.startHour);
  return (
    <div
      className="mx-4 mb-3 flex items-center justify-between rounded-2xl bg-paper px-4 py-3"
      aria-label={`${usual} to ${better}`}
    >
      <span className="font-display text-xl text-mute line-through decoration-2">{usual}</span>
      <svg width="28" height="14" viewBox="0 0 28 14" aria-hidden="true">
        <path
          d="M1 7h24M19 1l6 6-6 6"
          stroke="#1B2559"
          strokeWidth="2"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className="font-display text-2xl font-semibold text-leaf">{better}</span>
    </div>
  );
}

function TipList({ tips }) {
  return (
    <ul className="space-y-3 px-4 pb-3">
      {tips.map((tip) => (
        <li key={tip.text} className="flex gap-3">
          <span className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-clay" aria-hidden="true" />
          <div>
            <p className="text-base leading-snug">{tip.text}</p>
            <p className="mt-0.5 text-sm text-mute">{tip.physics}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** One family member's plan: risk, time shift, tips, dose saved, read-aloud and share. */
export function PlanCard({ card, lang, onShare }) {
  return (
    <article className="card !p-0 overflow-hidden">
      <CardHeader card={card} lang={lang} />
      {card.numbers.changed && <TimeShift numbers={card.numbers} />}
      {card.headline && <p className="px-4 pb-1 text-lg font-semibold">{card.headline}</p>}
      <TipList tips={card.tips} />
      <p className="px-4 pb-3 text-sm text-mute">
        {t(lang, 'saved')}: <b className="text-ink">{Math.round(card.numbers.doseSavedUg)} µg</b>
      </p>
      <div className="flex gap-2 border-t border-line p-3">
        <button className="btn-ghost flex-1" onClick={() => speak(spokenText(card), VOICE[lang])}>
          {t(lang, 'listen')}
        </button>
        <button className="btn flex-1" onClick={() => onShare(card)}>
          {t(lang, 'share')}
        </button>
      </div>
    </article>
  );
}
