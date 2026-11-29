/** Labelled form controls. The label wraps the control, so clicking it focuses the field. */
export function Field({ label, onChange, className = 'block', ...inputProps }) {
  return (
    <label className={className}>
      <span className="lbl">{label}</span>
      <input className="inp" onChange={(e) => onChange(e.target.value)} {...inputProps} />
    </label>
  );
}

/** A number input that reports numbers, not strings. */
export function NumberField({ onChange, ...props }) {
  return (
    <Field type="number" inputMode="decimal" onChange={(v) => onChange(Number(v))} {...props} />
  );
}

export function SelectField({ label, value, onChange, className = 'block', children }) {
  return (
    <label className={className}>
      <span className="lbl">{label}</span>
      <select className="inp" value={value} onChange={(e) => onChange(e.target.value)}>
        {children}
      </select>
    </label>
  );
}
