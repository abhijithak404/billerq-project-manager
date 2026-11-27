import colors from 'tailwindcss/colors';

/**
 * Colour standard for the Project Manager module (see src/pages/ProjectManager/theme.js).
 * Components use only these names plus `slate` for neutrals. To re-brand, change the
 * palettes here.
 */
const palette = {
  // BillerQ blue from the logo (#0079FF = 600). Shades generated in OKLCH so they stay even.
  // primary actions, selection, links, "in progress"
  brand: {
    50: '#EFF6FF',
    100: '#DDEBFF',
    200: '#C0D9FF',
    300: '#95C0FF',
    400: '#5C9EFE',
    500: '#2E87FF',
    600: '#0079FF',
    700: '#025BC2',
    800: '#00489E',
    900: '#01397F',
    950: '#002455',
  },
  success: colors.emerald, // completed, paid, approved, on track
  warning: colors.amber, // due soon, pending, needs action
  danger: colors.rose, // overdue, delayed, missing, errors
};

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: palette,
      fontFamily: { sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'] },
      // Project Manager dashboard motion. `backwards` fill so hover transforms still work after the entrance.
      keyframes: {
        'fade-up': { '0%': { opacity: '0', transform: 'translateY(12px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
        'grow-x': { '0%': { transform: 'scaleX(0)' }, '100%': { transform: 'scaleX(1)' } },
        'grow-y': { '0%': { transform: 'scaleY(0)' }, '100%': { transform: 'scaleY(1)' } },
        draw: { '0%': { strokeDashoffset: 'var(--draw-from, 100)' }, '100%': { strokeDashoffset: 'var(--draw-to, 0)' } },
        pop: { '0%': { opacity: '0', transform: 'scale(.96) translateY(4px)' }, '100%': { opacity: '1', transform: 'scale(1) translateY(0)' } },
        'fade-in': { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
      },
      animation: {
        'fade-up': 'fade-up .55s cubic-bezier(.2,.75,.25,1) backwards',
        'grow-x': 'grow-x .9s cubic-bezier(.2,.75,.25,1) backwards',
        'grow-y': 'grow-y .8s cubic-bezier(.2,.75,.25,1) backwards',
        draw: 'draw 1.2s cubic-bezier(.4,0,.2,1) backwards',
        pop: 'pop .22s cubic-bezier(.2,.75,.25,1) backwards',
        'fade-in': 'fade-in .6s ease-out backwards',
      },
      // Chevron for <select>: replaces the native arrow so it sits 10px from the edge in every browser.
      backgroundImage: {
        'select-chevron':
          "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20' fill='none' stroke='%2394a3b8' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 8l4 4 4-4'/%3E%3C/svg%3E\")",
      },
      boxShadow: {
        card: '0 1px 2px rgba(16,24,40,.04), 0 2px 12px -2px rgba(16,24,40,.06)',
        lift: '0 2px 4px rgba(16,24,40,.04), 0 16px 32px -12px rgba(16,24,40,.16)',
      },
    },
  },
  plugins: [],
};
