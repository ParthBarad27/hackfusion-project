export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          green: '#9cf06a',
          greenDark: '#76da65',
          blue: '#0c45b3',
          blueLight: '#117cec',
          white: '#fdfdfd',
        },
      },
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
      },
      keyframes: {
        fadeInUp: {
          from: { opacity: '0', transform: 'translateY(20px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        fadeIn: {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        slideInRight: {
          from: { transform: 'translateX(100%)' },
          to: { transform: 'translateX(0)' },
        },
        slideInLeft: {
          from: { transform: 'translateX(-100%)' },
          to: { transform: 'translateX(0)' },
        },
        scaleIn: {
          from: { opacity: '0', transform: 'scale(0.95)' },
          to: { opacity: '1', transform: 'scale(1)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        pulse_ring: {
          '0%': { transform: 'scale(1)', opacity: '1' },
          '100%': { transform: 'scale(1.4)', opacity: '0' },
        },
        shimmer: {
          from: { backgroundPosition: '-200% 0' },
          to: { backgroundPosition: '200% 0' },
        },
        shake: {
          '0%, 100%': { transform: 'translateX(0)' },
          '25%': { transform: 'translateX(-10px)' },
          '75%': { transform: 'translateX(10px)' },
        },
        wave_pulse: {
          '0%': { r: '8', opacity: '1' },
          '100%': { r: '40', opacity: '0' },
        },
        bounce_dots: {
          '0%, 100%': { transform: 'translateY(0)', opacity: '1' },
          '50%': { transform: 'translateY(-6px)', opacity: '0.6' },
        },
      },
      animation: {
        fadeInUp: 'fadeInUp 0.4s ease-out',
        fadeIn: 'fadeIn 0.3s ease-out',
        slideInRight: 'slideInRight 0.3s ease-out',
        slideInLeft: 'slideInLeft 0.3s ease-out',
        scaleIn: 'scaleIn 0.2s ease-out',
        float: 'float 3s ease-in-out infinite',
        pulse_ring: 'pulse_ring 2s ease-out infinite',
        shimmer: 'shimmer 1.5s ease-in-out infinite',
        shake: 'shake 0.4s ease-in-out',
        wave_pulse: 'wave_pulse 1.5s ease-out infinite',
        bounce_dots: 'bounce_dots 1.4s infinite',
      },
    },
  },
};

