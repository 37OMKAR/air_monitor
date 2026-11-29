import { useState } from 'react';
import { t } from '../i18n.js';
import { postSky } from '../api.js';
import { PageHero } from './PageHero.jsx';
import { analyseSkyPhoto } from './skyPhoto.js';

const FOCUS_RING =
  'focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-ink';

function CameraIcon() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
      <circle cx="12" cy="13" r="3.5" />
    </svg>
  );
}

function PhotoButton({ onFile }) {
  return (
    <label className={`btn flex cursor-pointer items-center justify-center gap-2 ${FOCUS_RING}`}>
      <CameraIcon />
      <span>Take a photo</span>
      <input
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        onChange={onFile}
      />
    </label>
  );
}

function Description({ result }) {
  return (
    <div className="space-y-1" role="status">
      {result.text && <p className="text-lg leading-snug">{result.text}</p>}
      {result.note && <p className="text-sm text-mute">{result.note}</p>}
      {result.err && <p className="text-sm text-smog">{result.err}</p>}
    </div>
  );
}

/** Photograph the skyline: an on-device haze score first, then Gemini's description when it arrives. */
export function SkyCheck({ lang }) {
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);

  const onFile = async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    setBusy(true);
    try {
      const { haze, imageBase64 } = await analyseSkyPhoto(file);
      setResult({ haze });
      const body = {
        imageBase64,
        mime: 'image/jpeg',
        lang,
        hazeScore: haze.score,
        hazeLabel: haze.label,
      };
      const description = await postSky(body).catch((e) => ({ text: null, err: e.message }));
      setResult({ haze, ...description });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <PageHero
        title={t(lang, 'sky')}
        subtitle={t(lang, 'skySub')}
        big={result ? Math.round(result.haze.score) : null}
        unit={result ? `/100 · ${result.haze.label}` : null}
      />
      <div className="card space-y-3">
        <p className="text-sm text-mute">
          Point at the distant skyline or trees, not only blank sky. Works best in daylight.
        </p>
        <PhotoButton onFile={onFile} />
        {busy && <p role="status">{t(lang, 'loading')}</p>}
        {result && <Description result={result} />}
      </div>
    </div>
  );
}
