import { useEffect, useRef } from 'react';
import { t } from '../i18n.js';
import { SharePoster } from './plans/SharePoster.jsx';
import { shareElementAsImage } from './plans/shareImage.js';

/** Closes the dialog when Escape is pressed. */
function useEscape(onClose) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
}

/** A modal preview of the share card with Share and Close buttons. Escape or a click outside closes it. */
export function ShareModal({ card, lang, onClose }) {
  const posterRef = useRef(null);
  useEscape(onClose);
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Share card"
      className="fixed inset-0 z-[1000] overflow-auto bg-ink/70 p-4"
    >
      {/* A real button is the click-away target, so it works for keyboard and screen readers too. */}
      <button
        type="button"
        aria-hidden="true"
        tabIndex={-1}
        className="fixed inset-0 h-full w-full cursor-default"
        onClick={onClose}
      />
      <div className="relative mx-auto max-w-sm space-y-3">
        <SharePoster ref={posterRef} card={card} lang={lang} />
        <button className="btn w-full" onClick={() => shareElementAsImage(posterRef.current)}>
          {t(lang, 'share')}
        </button>
        <button className="btn-ghost w-full !bg-white" onClick={onClose} aria-label="Close">
          ✕
        </button>
      </div>
    </div>
  );
}
