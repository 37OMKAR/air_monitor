import { useState } from 'react';
import { t } from '../i18n.js';
import { newMember } from '../demo.js';
import { MAX_FAMILY } from '../logic/limits.js';
import { PageHero } from './PageHero.jsx';
import { MemberForm } from './setup/MemberForm.jsx';
import { currentLocation } from './setup/currentLocation.js';

/** First-run screen: who is in the family, and where. Also offers the no-keys demo. */
export function Setup({ init, lang, onDone, onDemo }) {
  const [family, setFamily] = useState(init.family);
  const [loc, setLoc] = useState(init.loc);
  const replaceAt = (index, member) => setFamily(family.map((m, i) => (i === index ? member : m)));
  const removeAt = (index) => setFamily(family.filter((_, i) => i !== index));
  const locate = () => currentLocation().then(setLoc, (error) => alert(error.message));
  const ready = loc && family.every((m) => m.name);
  return (
    <div className="space-y-4">
      <PageHero
        title={t(lang, 'family')}
        subtitle="Tell us who is in your family and when they usually go out."
      />
      {family.map((member, i) => (
        <MemberForm
          key={member.id}
          member={member}
          lang={lang}
          canRemove={family.length > 1}
          onChange={(m) => replaceAt(i, m)}
          onRemove={() => removeAt(i)}
        />
      ))}
      {family.length < MAX_FAMILY && (
        <button className="btn-ghost w-full" onClick={() => setFamily([...family, newMember()])}>
          {t(lang, 'add')}
        </button>
      )}
      <button className="btn-ghost w-full" onClick={locate}>
        {t(lang, 'locate')}
      </button>
      <p className="text-sm text-mute" role="status">
        {loc ? `${loc.lat}, ${loc.lon}` : '—'}
      </p>
      <button className="btn-ghost w-full" onClick={onDemo}>
        {t(lang, 'demo')}
      </button>
      <button className="btn w-full" disabled={!ready} onClick={() => onDone(family, loc)}>
        {t(lang, 'start')}
      </button>
    </div>
  );
}
