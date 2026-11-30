import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        juba: {
          canvas: '#E7E2D8',
          surface: '#F4F1EA',
          subtle: '#EDE8DF',
          border: '#D5CEC2',
          ink: '#142228',
        },
        nile: {
          50: '#E5F0F2',
          100: '#C8E0E4',
          200: '#9BC4CC',
          300: '#68A3B0',
          400: '#3B8294',
          500: '#1F6A7D',
          600: '#165566',
          700: '#0F4C5C',
          800: '#0C3D4A',
          900: '#082B35',
        },
        savanna: {
          50: '#FBF3E0',
          100: '#F5E2B8',
          400: '#E5A336',
          500: '#D98B1E',
          600: '#C27414',
          700: '#9A570E',
        },
        emergency: {
          50: '#FBEAEA',
          100: '#F6D1D1',
          600: '#C82828',
          700: '#A51D1D',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Outfit"', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

export default config;
