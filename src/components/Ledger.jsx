import { useState } from 'react';
import { t } from '../i18n.js';
import { choiceIds, compareChoices } from '../logic/ledger.js';
import { NumberField, SelectField } from './Field.jsx';
import { PageHero } from './PageHero.jsx';
import { TXT } from './ui.js';

const DEFAULT_KM = 5;
const DEFAULT_AGE = 30;

const percent = (value, max) => `${(value / max) * 100}%`;

function Bar({ share, color }) {
  return (
    <div className="mt-1 h-2.5 rounded-full bg-paper" aria-hidden="true">
      <div className={`h-2.5 rounded-full ${color}`} style={{ width: share }} />
    </div>
  );
}

/** One travel choice: what it emits against what you breathe on the way. */
function LedgerRow({ row, maxDose, maxCo2, lang }) {
  return (
    <li className="card">
      <div className="flex items-baseline justify-between">
        <p className="font-display text-xl font-semibold">{row.label}</p>
        <p className="text-sm text-mute">{Math.round(row.minutes)} min</p>
      </div>
      <p className="mt-2 text-sm">
        {t(lang, 'emit')}: <b>{Math.round(row.emit.co2_g)} g CO₂</b>
      </p>
      <Bar share={percent(row.emit.co2_g, maxCo2)} color="bg-sky" />
      <p className="mt-2 text-sm">
        {t(lang, 'breathe')}:{' '}
        <b style={{ color: TXT.red }}>
          {Math.round(row.breathe.doseUg)} µg ≈ {row.breathe.cigarettes.toFixed(2)} {t(lang, 'cig')}
        </b>
      </p>
      <Bar share={percent(row.breathe.doseUg, maxDose)} color="bg-clay" />
      {!row.verified && <p className="mt-2 text-xs text-mute">Indicative emission factors</p>}
    </li>
  );
}

const lowestDose = (rows) => rows.reduce((a, b) => (b.breathe.doseUg < a.breathe.doseUg ? b : a));

/** Compares every travel choice for a trip of `km`, for the chosen family member. */
export function Ledger({ snap, family, lang }) {
  const [km, setKm] = useState(DEFAULT_KM);
  const [who, setWho] = useState(0);
  const age = family[who]?.age ?? DEFAULT_AGE;
  const conc = snap.hours[snap.nowIndex].pm25c ?? 0;
  const rows = km > 0 ? compareChoices(choiceIds(), km, { conc, age }) : [];
  const maxDose = Math.max(1, ...rows.map((r) => r.breathe.doseUg));
  const maxCo2 = Math.max(1, ...rows.map((r) => r.emit.co2_g));
  const best = rows.length ? lowestDose(rows) : null;
  return (
    <div className="space-y-4">
      <PageHero
        title={t(lang, 'ledger')}
        subtitle={t(lang, 'ledgerHelp')}
        big={best ? best.breathe.cigarettes.toFixed(2) : null}
        unit={best ? `${t(lang, 'cig')} · ${best.label}` : null}
      />
      <div className="card grid grid-cols-2 gap-3">
        <NumberField label="km" min="0.5" step={0.5} value={km} onChange={setKm} />
        <SelectField label={t(lang, 'name')} value={who} onChange={(v) => setWho(Number(v))}>
          {family.map((member, i) => (
            <option key={member.id} value={i}>
              {member.name}
            </option>
          ))}
        </SelectField>
      </div>
      <ul className="space-y-3">
        {rows.map((row) => (
          <LedgerRow key={row.choice} row={row} maxDose={maxDose} maxCo2={maxCo2} lang={lang} />
        ))}
      </ul>
    </div>
  );
}
