// Colours for the illustrated landscape. The sky follows time of day and air quality.
export const SKY = {
  clean: ['#8F8DF2', '#D3A9F0', '#FFD6C4'],
  hazy: ['#7F8FD0', '#C3B4D8', '#F2CBB0'],
  smog: ['#5F6786', '#B2A29F', '#E9B07A'],
  night: ['#1B2A78', '#3F5BD0', '#8DB4F5'],
};

export const LANDSCAPE = {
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
