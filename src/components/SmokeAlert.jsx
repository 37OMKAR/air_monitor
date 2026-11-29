import { t } from '../i18n.js';

/** Upwind-fire summary. The count is always a lower bound, and the label says so. */
export function SmokeAlert({ smoke, lang }) {
  return (
    <div
      className="rounded-3xl bg-[#FFF3EA] border border-[#FFD9C0] p-4 flex gap-3 items-start"
      role="status"
    >
      <span className="mt-2 h-3 w-3 rounded-full bg-clay shrink-0" aria-hidden="true" />
      <div>
        <p className="font-bold">{smoke.label}</p>
        {smoke.etaHours != null && (
          <p className="text-sm text-mute">
            {t(lang, 'eta')} {Math.round(smoke.etaHours)} h
          </p>
        )}
      </div>
    </div>
  );
}
