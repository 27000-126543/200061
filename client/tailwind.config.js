/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        space: {
          900: '#0a0e17',
          800: '#111827',
          700: '#1e293b',
          600: '#334155',
          500: '#475569',
        },
        energy: '#fbbf24',
        metal: '#cd7f32',
        crystal: '#00ced1',
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      }
    },
  },
  plugins: [],
}
