/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Cairo', 'Tahoma', 'Arial', 'sans-serif'],
      },
      colors: {
        navy: {
          900: '#0B1E36',
          800: '#0F2744',
          700: '#1E3A5F',
          600: '#2B517F',
        },
        gold: {
          600: '#9A7414',
          500: '#C59B27',
          400: '#E5C158',
          100: '#F7EFE0',
        },
      },
    },
  },
  plugins: [],
};
