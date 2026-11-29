export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        paper: '#EEF3FF',
        ink: '#1B2559',
        clay: '#FF8A5B',
        leaf: '#0B7A66',
        smog: '#C4262B',
        amber2: '#A15C00',
        line: '#DDE5F7',
        mute: '#5B6794',
        sky: '#4F8DF5',
      },
      fontFamily: {
        display: ['Outfit', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
