const FAR_RANGE =
  'M-10 175 L40 118 L70 142 L120 82 L175 150 L215 112 L270 160 L320 100 L400 170 V345 H-10Z';
const FAR_LIT =
  'M120 82 L175 150 L140 150 L128 112Z M320 100 L400 170 L350 170 L328 128Z M40 118 L70 142 L52 146Z M215 112 L270 160 L236 160Z';
const FAR_SHADE =
  'M120 82 L70 142 L100 150 L112 112Z M320 100 L270 160 L300 164 L312 126Z M215 112 L175 150 L200 152Z';
const FAR_SNOW =
  'M120 82 L100 108 L112 104 L122 116 L132 102 L142 108Z M320 100 L304 122 L314 118 L322 128 L332 116 L342 124Z M40 118 L28 134 L38 130 L46 138Z';
const NEAR_RANGE = 'M-10 205 L60 160 L110 190 L170 150 L230 195 L300 155 L400 200 V345 H-10Z';
const NEAR_LIT = 'M170 150 L230 195 L200 195 L182 168Z M300 155 L400 200 L340 200 L312 172Z';
const NEAR_SHADE = 'M170 150 L110 190 L140 192 L158 168Z M60 160 L-10 205 L40 205Z';
const SHADE = '#1B2559';

/** Two faceted mountain ranges (lit and shaded faces, snow caps) fading into mist. */
export function Mountains({ colors, night }) {
  return (
    <>
      <path d={FAR_RANGE} fill="url(#far)" />
      <path d={FAR_LIT} fill="#fff" opacity={night ? 0.1 : 0.22} />
      <path d={FAR_SHADE} fill={SHADE} opacity=".14" />
      <path d={FAR_SNOW} fill={colors.snow} opacity=".9" />
      <path d={NEAR_RANGE} fill="url(#near)" />
      <path d={NEAR_LIT} fill="#fff" opacity=".16" />
      <path d={NEAR_SHADE} fill={SHADE} opacity=".16" />
      <rect x="0" y="150" width="390" height="90" fill="url(#mist)" />
    </>
  );
}
