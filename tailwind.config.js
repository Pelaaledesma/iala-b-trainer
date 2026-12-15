/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
      colors: {
        deep: '#0B132B',
        panel: '#1C2541',
        panel2: '#26325c',
        gold: '#FCA311',
      },
    },
  },
  plugins: [],
};
