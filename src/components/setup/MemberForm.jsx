import { t } from '../../i18n.js';
import { ACTIVITIES } from '../../logic/limits.js';
import { Field, NumberField, SelectField } from '../Field.jsx';

/** The editable card for one family member. */
export function MemberForm({ member, lang, canRemove, onChange, onRemove }) {
  const set = (field) => (value) => onChange({ ...member, [field]: value });
  return (
    <div className="card grid grid-cols-2 gap-3">
      <Field
        className="block col-span-2"
        label={t(lang, 'name')}
        value={member.name}
        onChange={set('name')}
      />
      <NumberField
        label={t(lang, 'age')}
        min="0"
        max="110"
        value={member.age}
        onChange={set('age')}
      />
      <SelectField label={t(lang, 'activity')} value={member.activity} onChange={set('activity')}>
        {ACTIVITIES.map((activity) => (
          <option key={activity}>{activity}</option>
        ))}
      </SelectField>
      <NumberField
        label={t(lang, 'startHour')}
        min="0"
        max="23"
        value={member.startHour}
        onChange={set('startHour')}
      />
      <NumberField
        label={t(lang, 'hours')}
        min="1"
        max="6"
        value={member.durationH}
        onChange={set('durationH')}
      />
      {canRemove && (
        <button className="btn-ghost col-span-2" aria-label="Remove person" onClick={onRemove}>
          ✕
        </button>
      )}
    </div>
  );
}
