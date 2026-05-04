/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          primary: '#000000',
          accent: '#FFD700',
          background: '#FFFFFF',
        },
      },
      fontFamily: {
        display: ['"Archivo Black"', '"Arial Black"', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        gym: '0 10px 30px rgba(0, 0, 0, 0.12)',
        'gym-strong': '0 12px 40px rgba(0, 0, 0, 0.22)',
      },
      borderRadius: {
        gym: '0.75rem',
      },
      letterSpacing: {
        strong: '0.08em',
      },
    },
  },
}
