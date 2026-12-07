/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        teal: { 950: '#002b28', 900: '#003F3B', 800: '#0a524d', 700: '#17665f', 600: '#2a7f77', 100: '#dcebe9', 50: '#eef5f4' },
        lime: { DEFAULT: '#D8F36A', 300: '#e4f78f', 400: '#D8F36A', 500: '#c9e84f', 100: '#f3fbd0' },
        ink: { DEFAULT: '#172B2A', 700: '#2f4543', 500: '#5d7371', 400: '#869a98', 300: '#b6c3c1', 200: '#dfe6e5', 100: '#edf1f0' },
        canvas: '#F6F7F7',
        ok: { DEFAULT: '#16a34a', soft: '#dcfce7' },
        warn: { DEFAULT: '#ca8a04', soft: '#fef3c7' },
        bad: { DEFAULT: '#dc2626', soft: '#fee2e2' },
      },
      fontFamily: { sans: ['Poppins', 'ui-sans-serif', 'system-ui', 'sans-serif'] },
      borderRadius: { '2xl': '1rem', '3xl': '1.5rem' },
      boxShadow: {
        soft: '0 1px 2px rgba(23,43,42,.04), 0 6px 20px -6px rgba(23,43,42,.08)',
        lift: '0 2px 4px rgba(23,43,42,.05), 0 14px 32px -10px rgba(23,43,42,.18)',
      },
      keyframes: {
        'fade-up': { '0%': { opacity: 0, transform: 'translateY(8px)' }, '100%': { opacity: 1, transform: 'none' } },
        'pop': { '0%': { opacity: 0, transform: 'scale(.96)' }, '100%': { opacity: 1, transform: 'none' } },
        'slide-in': { '0%': { transform: 'translateX(-100%)' }, '100%': { transform: 'none' } },
        'toast-in': { '0%': { opacity: 0, transform: 'translateX(24px)' }, '100%': { opacity: 1, transform: 'none' } },
        shimmer: { '100%': { transform: 'translateX(100%)' } },
      },
      animation: {
        'fade-up': 'fade-up .35s ease-out both', pop: 'pop .18s ease-out both', 'slide-in': 'slide-in .25s ease-out both',
        'toast-in': 'toast-in .25s ease-out both',
      },
    },
  },
  plugins: [],
};
