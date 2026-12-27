import type { Config } from 'tailwindcss';

/**
 * Design tokens for "The clean shop window". The rules behind them are in
 * docs/DESIGN_SYSTEM.md; the values live in app/globals.css as RGB triplets so
 * the same class works in light and dark.
 *
 *   ink     neutral, near-black. Text, borders and dark areas.
 *   brand   near-black. The one main action, links and "selected".
 *   sun     mustard. A rare accent, always with ink text on it.
 *   canvas  white page; `surface` is anything raised on it.
 */
const ramp = (name: string, steps: (number | string)[]) =>
  Object.fromEntries(steps.map((step) => [step, `rgb(var(--${name}-${step}) / <alpha-value>)`]));
const status = (name: string) => ramp(name, [50, 100, 200, 500, 600, 700, 800]);

const config: Config = {
  darkMode: ['class'],
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: 'rgb(var(--canvas) / <alpha-value>)',
        surface: 'rgb(var(--surface) / <alpha-value>)',
        ink: ramp('ink', [25, 50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950]),
        brand: ramp('brand', [50, 100, 200, 300, 400, 500, 600, 700, 800, 900]),
        // Static in both themes: dark bands, and what sits on them.
        home: {
          night: '#17181A',
          forest: '#0E0F10',
          mist: 'rgb(var(--home-mist) / <alpha-value>)',
        },
        sun: { DEFAULT: '#F0A81C', 300: '#F7C766', 600: '#D68F0A' },
        success: status('success'),
        warning: status('warning'),
        danger: status('danger'),
        info: status('info'),
        rating: ramp('rating', [400, 500, 600]),
      },

      fontFamily: {
        sans: ['var(--font-sans)', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        display: ['var(--font-display)', 'var(--font-sans)', 'system-ui', 'sans-serif'],
      },

      // Nothing on screen is smaller than 12px.
      fontSize: {
        '2xs': ['0.75rem', { lineHeight: '1.05rem' }],
        xs: ['0.8125rem', { lineHeight: '1.2rem' }],
        sm: ['0.875rem', { lineHeight: '1.35rem' }],
        md: ['0.9375rem', { lineHeight: '1.45rem' }],
        h3: ['1.0625rem', { lineHeight: '1.35', letterSpacing: '-0.01em', fontWeight: '650' }],
        h2: ['1.375rem', { lineHeight: '1.2', letterSpacing: '-0.02em', fontWeight: '700' }],
        h1: ['clamp(1.625rem, 1.45rem + 0.9vw, 2.125rem)', { lineHeight: '1.12', letterSpacing: '-0.025em', fontWeight: '700' }],
        display: ['clamp(2.25rem, 1.55rem + 3vw, 4rem)', { lineHeight: '1', letterSpacing: '-0.035em', fontWeight: '750' }],
      },

      // Soft corners: 12 for fields, 20 for cards, 28 for pictures and sheets. Buttons are pills.
      borderRadius: {
        md: '0.5rem',
        lg: '0.75rem',
        xl: '1rem',
        '2xl': '1.25rem',
        '3xl': '1.75rem',
      },

      // Borders do the separating. A shadow means "this floats above the page".
      boxShadow: {
        xs: '0 1px 1px 0 rgb(20 20 22 / 0.04)',
        sm: '0 1px 2px 0 rgb(20 20 22 / 0.06)',
        card: '0 1px 2px 0 rgb(20 20 22 / 0.03)',
        md: '0 2px 8px -2px rgb(20 20 22 / 0.10)',
        lg: '0 8px 24px -8px rgb(20 20 22 / 0.18)',
        xl: '0 16px 40px -12px rgb(20 20 22 / 0.24)',
        '2xl': '0 20px 56px -16px rgb(20 20 22 / 0.32)',
      },

      ringColor: { DEFAULT: 'rgb(var(--ring) / 0.35)' },
      ringOffsetColor: { DEFAULT: 'rgb(var(--canvas))' },

      keyframes: {
        'fade-in': { from: { opacity: '0' }, to: { opacity: '1' } },
        'fade-up': {
          from: { opacity: '0', transform: 'translateY(6px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'scale-in': {
          from: { opacity: '0', transform: 'scale(0.98)' },
          to: { opacity: '1', transform: 'scale(1)' },
        },
        'slide-up-sheet': { from: { transform: 'translateY(24px)', opacity: '0' }, to: { transform: 'translateY(0)', opacity: '1' } },
      },
      animation: {
        'fade-in': 'fade-in 180ms ease-out both',
        'fade-up': 'fade-up 200ms cubic-bezier(0.2, 0.8, 0.2, 1) both',
        'scale-in': 'scale-in 150ms cubic-bezier(0.2, 0.8, 0.2, 1) both',
        'slide-up-sheet': 'slide-up-sheet 220ms cubic-bezier(0.2, 0.8, 0.2, 1) both',
      },
      transitionTimingFunction: { out: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
    },
  },
  plugins: [],
};
export default config;
