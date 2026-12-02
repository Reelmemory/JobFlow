/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,ts,jsx,tsx}',
    './components/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-outfit)', 'system-ui', 'sans-serif'],
      },
      colors: {
        brand: {
          DEFAULT: 'var(--jf-accent)',
          hover: 'var(--jf-accent-hover)',
          ink: 'var(--jf-ink)',
          muted: 'var(--jf-muted)',
          canvas: 'var(--jf-canvas)',
          surface: 'var(--jf-surface)',
          border: 'var(--jf-border)',
          mint: 'var(--jf-mint)',
        },
      },
    },
  },
  plugins: [],
}
