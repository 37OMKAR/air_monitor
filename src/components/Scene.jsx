import React from 'react';

export const SKY = {
  clean: ['#8F8DF2', '#D3A9F0', '#FFD6C4'],
  hazy: ['#7F8FD0', '#C3B4D8', '#F2CBB0'],
  smog: ['#5F6786', '#B2A29F', '#E9B07A'],
  night: ['#1B2A78', '#3F5BD0', '#8DB4F5'],
};
const PAL = {
  clean: {
    far: '#8C84D6',
    near: '#6D63BE',
    snow: '#F4E9FF',
    mist: 0.35,
    forest: ['#2F7A5A', '#1F5E4A'],
    field: ['#E8C14A', '#C99A2E'],
    trunk: '#5B3A2B',
    sun: '#FFC9A8',
  },
  hazy: {
    far: '#9A98B8',
    near: '#8483A6',
    snow: '#E8E2EE',
    mist: 0.55,
    forest: ['#5F8372', '#4B6B5E'],
    field: ['#D2B96F', '#B79B52'],
    trunk: '#5B4A40',
    sun: '#F0B68C',
  },
  smog: {
    far: '#A09AA6',
    near: '#8C8493',
    snow: '#DDD3CE',
    mist: 0.7,
    forest: ['#66796F', '#55675F'],
    field: ['#C9B27A', '#A99359'],
    trunk: '#54463E',
    sun: '#EBA66B',
  },
  night: {
    far: '#4C63BC',
    near: '#35479A',
    snow: '#DCE8FF',
    mist: 0.3,
    forest: ['#1D3A7A', '#142A5E'],
    field: ['#C9DAFF', '#9FB8F0'],
    trunk: '#2A2F5E',
    sun: '#F5F3FF',
  },
};

function Pine({ x, y, s = 1, f1, f2, trunk, snow }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x="-2.5" y="0" width="5" height="26" fill={trunk} />
      <path d="M0-92 L22-48 H9 L28-14 H11 L32 22 H-32 L-11-14 H-28 L-9-48 H-22Z" fill={f1} />
      <path d="M0-92 L22-48 H9 L28-14 H11 L32 22 H0Z" fill={f2} opacity=".55" />
      {snow && <path d="M0-92 L9-70 L-9-70Z M-9-48 L-22-48 L-14-60Z" fill="#fff" opacity=".85" />}
    </g>
  );
}

export function Scene({ mode }) {
  const c = PAL[mode],
    night = mode === 'night';
  const trees = [
    [150, 238, 0.28],
    [175, 244, 0.34],
    [128, 246, 0.3],
    [212, 240, 0.26],
    [236, 246, 0.32],
    [260, 242, 0.27],
    [284, 248, 0.34],
    [320, 243, 0.3],
    [350, 249, 0.36],
  ];
  return (
    <svg
      viewBox="0 0 390 345"
      preserveAspectRatio="xMidYMax slice"
      className="absolute inset-x-0 bottom-0 w-full h-[80%]"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="mist" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#fff" stopOpacity={c.mist} />
        </linearGradient>
        <linearGradient id="far" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c.far} />
          <stop offset="1" stopColor={c.far} stopOpacity=".45" />
        </linearGradient>
        <linearGradient id="near" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c.near} />
          <stop offset="1" stopColor={c.near} stopOpacity=".5" />
        </linearGradient>
        <radialGradient id="glow" cx="0.65" cy="0.45" r="0.42">
          <stop offset="0" stopColor="#fff" stopOpacity={night ? 0.18 : 0.45} />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="fld" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c.field[0]} />
          <stop offset="1" stopColor={c.field[1]} />
        </linearGradient>
      </defs>
      {night ? (
        <g fill="#fff">
          {[
            [30, 20],
            [90, 50],
            [170, 15],
            [260, 40],
            [340, 22],
            [140, 70],
            [300, 80],
            [60, 95],
          ].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={i % 3 ? 1.1 : 1.8} opacity=".85" />
          ))}
          <circle cx="250" cy="122" r="20" fill={c.sun} />
          <circle cx="250" cy="122" r="32" fill="#fff" opacity=".12" />
        </g>
      ) : (
        <g>
          <circle cx="250" cy="132" r="42" fill="#fff" opacity=".16" />
          <circle cx="250" cy="132" r="24" fill={c.sun} opacity=".95" />
        </g>
      )}
      <rect x="0" y="0" width="390" height="345" fill="url(#glow)" />
      <g fill="#fff" opacity={night ? 0.14 : 0.4}>
        <ellipse cx="90" cy="70" rx="60" ry="5" />
        <ellipse cx="120" cy="82" rx="42" ry="3.5" />
        <ellipse cx="320" cy="60" rx="55" ry="4.5" />
        <ellipse cx="290" cy="74" rx="34" ry="3" />
      </g>
      <path
        d="M-10 175 L40 118 L70 142 L120 82 L175 150 L215 112 L270 160 L320 100 L400 170 V345 H-10Z"
        fill="url(#far)"
      />
      <path
        d="M120 82 L175 150 L140 150 L128 112Z M320 100 L400 170 L350 170 L328 128Z M40 118 L70 142 L52 146Z M215 112 L270 160 L236 160Z"
        fill="#fff"
        opacity={night ? 0.1 : 0.22}
      />
      <path
        d="M120 82 L70 142 L100 150 L112 112Z M320 100 L270 160 L300 164 L312 126Z M215 112 L175 150 L200 152Z"
        fill="#1B2559"
        opacity=".14"
      />
      <path
        d="M120 82 L100 108 L112 104 L122 116 L132 102 L142 108Z M320 100 L304 122 L314 118 L322 128 L332 116 L342 124Z M40 118 L28 134 L38 130 L46 138Z"
        fill={c.snow}
        opacity=".9"
      />
      <path
        d="M-10 205 L60 160 L110 190 L170 150 L230 195 L300 155 L400 200 V345 H-10Z"
        fill="url(#near)"
      />
      <path
        d="M170 150 L230 195 L200 195 L182 168Z M300 155 L400 200 L340 200 L312 172Z"
        fill="#fff"
        opacity=".16"
      />
      <path
        d="M170 150 L110 190 L140 192 L158 168Z M60 160 L-10 205 L40 205Z"
        fill="#1B2559"
        opacity=".16"
      />
      <rect x="0" y="150" width="390" height="90" fill="url(#mist)" />
      <path d="M-10 222 Q80 205 160 220 T400 214 V345 H-10Z" fill={c.forest[1]} />
      {trees.map(([x, y, sc], i) => (
        <Pine
          key={i}
          x={x}
          y={y}
          s={sc}
          f1={c.forest[0]}
          f2={c.forest[1]}
          trunk={c.trunk}
          snow={night}
        />
      ))}
      <path d="M-10 250 Q60 232 140 246 T290 250 T400 244 V345 H-10Z" fill="url(#fld)" />
      <Pine x={72} y={262} s={0.9} f1={c.forest[1]} f2="#0d2a22" trunk={c.trunk} snow={night} />
      <Pine
        x={104}
        y={270}
        s={0.62}
        f1={c.forest[0]}
        f2={c.forest[1]}
        trunk={c.trunk}
        snow={night}
      />
      <Pine x={38} y={272} s={0.5} f1={c.forest[0]} f2={c.forest[1]} trunk={c.trunk} snow={night} />
      <rect x="0" y="120" width="390" height="130" fill="url(#mist)" opacity=".5" />
    </svg>
  );
}
