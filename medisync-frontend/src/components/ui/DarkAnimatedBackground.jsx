import { memo } from 'react';

/**
 * DarkAnimatedBackground - Dark animated background with particles and gradients
 * Perfect for auth pages with smooth flowing animations
 */
export const DarkAnimatedBackground = memo(({ intensity = 'medium' }) => {
  const intensityConfig = {
    low: { particleCount: 15, blurSize: 'blur-2xl', opacity: 0.4 },
    medium: { particleCount: 25, blurSize: 'blur-3xl', opacity: 0.5 },
    high: { particleCount: 40, blurSize: 'blur-4xl', opacity: 0.6 },
  };

  const config = intensityConfig[intensity] || intensityConfig.medium;

  return (
    <div className="absolute inset-0 overflow-hidden">
      {/* Deep dark gradient base */}
      <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900" />

      {/* Animated flowing gradients */}
      <div className="absolute inset-0">
        {/* Top-left flowing blob */}
        <div
          className={`absolute -top-40 -left-40 w-96 h-96 bg-gradient-to-br from-brand.green/20 to-transparent ${config.blurSize} animate-float`}
          style={{
            animationDuration: '8s',
            filter: 'blur(40px)',
          }}
        />
        
        {/* Top-right flowing blob */}
        <div
          className={`absolute -top-32 -right-32 w-80 h-80 bg-gradient-to-bl from-brand.blue/15 to-transparent ${config.blurSize} animate-float`}
          style={{
            animationDuration: '10s',
            animationDelay: '1s',
            filter: 'blur(35px)',
          }}
        />

        {/* Bottom-left flowing blob */}
        <div
          className={`absolute -bottom-40 -left-32 w-96 h-96 bg-gradient-to-tr from-brand.blueLight/10 to-transparent ${config.blurSize} animate-float`}
          style={{
            animationDuration: '12s',
            animationDelay: '2s',
            filter: 'blur(38px)',
          }}
        />

        {/* Bottom-right flowing blob */}
        <div
          className={`absolute -bottom-32 -right-40 w-96 h-96 bg-gradient-to-tl from-brand.green/15 to-transparent ${config.blurSize} animate-float`}
          style={{
            animationDuration: '9s',
            animationDelay: '0.5s',
            filter: 'blur(42px)',
          }}
        />

        {/* Center pulsing glow */}
        <div
          className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-gradient-to-r from-brand.green/5 via-brand.blue/5 to-brand.blueLight/5 rounded-full blur-3xl animate-pulse"
          style={{ animationDuration: '6s' }}
        />
      </div>

      {/* Animated floating particles */}
      <div className="absolute inset-0 overflow-hidden">
        {Array.from({ length: config.particleCount }).map((_, i) => {
          const randomX = Math.random() * 100;
          const randomY = Math.random() * 100;
          const randomSize = 2 + Math.random() * 8;
          const randomDuration = 15 + Math.random() * 20;
          const randomDelay = Math.random() * 5;
          const colors = ['bg-brand.green', 'bg-brand.blue', 'bg-brand.blueLight'];
          const randomColor = colors[Math.floor(Math.random() * colors.length)];

          return (
            <div
              key={`particle-${i}`}
              className={`absolute ${randomColor} rounded-full opacity-20 animate-float`}
              style={{
                left: `${randomX}%`,
                top: `${randomY}%`,
                width: `${randomSize}px`,
                height: `${randomSize}px`,
                animationDuration: `${randomDuration}s`,
                animationDelay: `${randomDelay}s`,
                filter: 'blur(1px)',
              }}
            />
          );
        })}
      </div>

      {/* Animated gradient lines */}
      <svg className="absolute inset-0 w-full h-full opacity-30" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="line-gradient-1" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="rgba(156, 240, 106, 0.3)" />
            <stop offset="50%" stopColor="rgba(12, 69, 179, 0.2)" />
            <stop offset="100%" stopColor="rgba(17, 124, 236, 0.1)" />
          </linearGradient>
          <linearGradient id="line-gradient-2" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="rgba(17, 124, 236, 0.2)" />
            <stop offset="50%" stopColor="rgba(156, 240, 106, 0.15)" />
            <stop offset="100%" stopColor="rgba(12, 69, 179, 0.1)" />
          </linearGradient>
        </defs>

        {/* Animated grid-like lines */}
        <line x1="0" y1="0" x2="100%" y2="100%" stroke="url(#line-gradient-1)" strokeWidth="1" opacity="0.3" />
        <line x1="100%" y1="0" x2="0" y2="100%" stroke="url(#line-gradient-2)" strokeWidth="1" opacity="0.3" />
        <line x1="0" y1="50%" x2="100%" y2="50%" stroke="rgba(156, 240, 106, 0.1)" strokeWidth="1" />
        <line x1="50%" y1="0" x2="50%" y2="100%" stroke="rgba(17, 124, 236, 0.1)" strokeWidth="1" />
      </svg>

      {/* Noise texture overlay */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 400 400' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' result='noise' /%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)' opacity='0.05'/%3E%3C/svg%3E")`,
          opacity: 0.5,
        }}
      />
    </div>
  );
});

DarkAnimatedBackground.displayName = 'DarkAnimatedBackground';
