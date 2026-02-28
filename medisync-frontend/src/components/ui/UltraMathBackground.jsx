import { memo } from 'react';

/**
 * UltraMathBackground - Enhanced dark-medium mathematical background
 * with advanced formulas, animated particles, and gradient overlays
 */
export const UltraMathBackground = memo(({ intensity = 'medium' }) => {
  const intensityConfig = {
    low: { opacity: 0.35, count: 12 },
    medium: { opacity: 0.5, count: 20 },
    high: { opacity: 0.65, count: 30 },
  };

  const config = intensityConfig[intensity] || intensityConfig.medium;

  // Advanced mathematical formulas
  const formulas = [
    'E = mc²',
    'F = ma',
    'a² + b² = c²',
    'φ = (1+√5)/2',
    '∫f(x)dx',
    '∂f/∂x',
    'Σ(n=1→∞)',
    '∇·E = ρ/ε₀',
    'e^(iπ) + 1 = 0',
    'S = k·ln(W)',
    '∮E·dl = -dΦ/dt',
    'PV = nRT',
    'λ = h/p',
    'ψ(x,t)',
    '∇²φ = 4πGρ',
    'H|ψ⟩ = E|ψ⟩',
    'ds² = -c²dt²',
    'F = q(E + v×B)',
    '∇×B = μ₀J',
    'ΔG = ΔH - TΔS',
    '∂²u/∂t²',
    'det(A - λI) = 0',
    'Tr(ρ) = 1',
    '⟨x|p⟩ = e^(ipx/ℏ)',
    'R_μν = g_μν',
    '∇·B = 0',
    'curl(F) = ∇×F',
    'div(grad φ)',
    'L = T - V',
    '∂L/∂q = 0',
  ];

  return (
    <div className="absolute inset-0 overflow-hidden">
      {/* Ultra colorful gradient background with brand colors */}
      <div className="absolute inset-0 bg-gradient-to-br from-brand.green/20 via-brand.blue/20 to-brand.blueLight/20" />
      
      {/* Animated gradient overlays */}
      <div className="absolute inset-0">
        <div className="absolute top-0 left-0 w-full h-1/2 bg-gradient-to-b from-brand.green/10 to-transparent animate-pulse" style={{ animationDuration: '4s' }} />
        <div className="absolute bottom-0 right-0 w-full h-1/2 bg-gradient-to-t from-brand.blue/10 to-transparent animate-pulse" style={{ animationDuration: '5s', animationDelay: '1s' }} />
      </div>

      {/* Grid pattern */}
      <svg className="absolute inset-0 w-full h-full" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern id="ultra-grid" width="50" height="50" patternUnits="userSpaceOnUse">
            <path
              d="M 50 0 L 0 0 0 50"
              fill="none"
              stroke="rgba(156, 240, 106, 0.1)"
              strokeWidth="0.5"
            />
          </pattern>
          <linearGradient id="grid-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="rgba(156, 240, 106, 0.2)" />
            <stop offset="50%" stopColor="rgba(12, 69, 179, 0.2)" />
            <stop offset="100%" stopColor="rgba(17, 124, 236, 0.2)" />
          </linearGradient>
        </defs>
        <rect width="100%" height="100%" fill="url(#ultra-grid)" opacity={config.opacity * 0.8} />
      </svg>

      {/* Animated mathematical formulas */}
      <div className="absolute inset-0 flex flex-wrap items-center justify-center gap-8 p-8">
        {formulas.slice(0, config.count).map((formula, index) => {
          const randomX = Math.random() * 100;
          const randomY = Math.random() * 100;
          const randomDelay = Math.random() * 5;
          const randomDuration = 20 + Math.random() * 30;
          const randomSize = 0.8 + Math.random() * 0.6;

          return (
            <div
              key={index}
              className="absolute select-none pointer-events-none font-mono font-bold animate-float"
              style={{
                left: `${randomX}%`,
                top: `${randomY}%`,
                fontSize: `${randomSize}rem`,
                color: index % 3 === 0 
                  ? 'rgba(156, 240, 106, 0.6)' 
                  : index % 3 === 1 
                    ? 'rgba(12, 69, 179, 0.6)' 
                    : 'rgba(17, 124, 236, 0.6)',
                textShadow: '0 0 20px rgba(156, 240, 106, 0.3)',
                animationDelay: `${randomDelay}s`,
                animationDuration: `${randomDuration}s`,
                transform: `rotate(${Math.random() * 30 - 15}deg)`,
              }}
            >
              {formula}
            </div>
          );
        })}
      </div>

      {/* Animated particles/dots */}
      <div className="absolute inset-0">
        {Array.from({ length: 25 }).map((_, i) => {
          const randomX = Math.random() * 100;
          const randomY = Math.random() * 100;
          const randomDelay = Math.random() * 3;
          const randomSize = 2 + Math.random() * 6;
          const randomDuration = 3 + Math.random() * 4;

          return (
            <div
              key={`particle-${i}`}
              className="absolute rounded-full animate-pulse"
              style={{
                left: `${randomX}%`,
                top: `${randomY}%`,
                width: `${randomSize}px`,
                height: `${randomSize}px`,
                background: i % 2 === 0 
                  ? 'radial-gradient(circle, rgba(156, 240, 106, 0.6) 0%, transparent 70%)'
                  : 'radial-gradient(circle, rgba(12, 69, 179, 0.6) 0%, transparent 70%)',
                boxShadow: i % 2 === 0 
                  ? '0 0 20px rgba(156, 240, 106, 0.4)' 
                  : '0 0 20px rgba(12, 69, 179, 0.4)',
                animationDelay: `${randomDelay}s`,
                animationDuration: `${randomDuration}s`,
              }}
            />
          );
        })}
      </div>

      {/* Large animated shapes */}
      <div className="absolute inset-0 pointer-events-none">
        <div 
          className="absolute w-96 h-96 rounded-full blur-3xl animate-float"
          style={{
            background: 'radial-gradient(circle, rgba(156, 240, 106, 0.15) 0%, transparent 70%)',
            top: '10%',
            left: '10%',
            animationDuration: '25s',
          }}
        />
        <div 
          className="absolute w-80 h-80 rounded-full blur-3xl animate-float"
          style={{
            background: 'radial-gradient(circle, rgba(12, 69, 179, 0.15) 0%, transparent 70%)',
            bottom: '10%',
            right: '10%',
            animationDuration: '30s',
            animationDelay: '2s',
          }}
        />
        <div 
          className="absolute w-64 h-64 rounded-full blur-3xl animate-float"
          style={{
            background: 'radial-gradient(circle, rgba(17, 124, 236, 0.12) 0%, transparent 70%)',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            animationDuration: '35s',
            animationDelay: '4s',
          }}
        />
      </div>

      {/* Matrix-style falling effect overlay */}
      <div className="absolute inset-0 pointer-events-none">
        {Array.from({ length: 15 }).map((_, i) => (
          <div
            key={`line-${i}`}
            className="absolute w-0.5 h-32 bg-gradient-to-b from-brand.green/40 via-brand.green/20 to-transparent animate-float"
            style={{
              left: `${(i * 7) + 5}%`,
              top: `-${Math.random() * 20}%`,
              animation: `fallDown ${5 + Math.random() * 10}s linear infinite`,
              animationDelay: `${Math.random() * 5}s`,
              transform: 'translateY(0)',
            }}
          />
        ))}
      </div>

      {/* Subtle noise texture overlay */}
      <div 
        className="absolute inset-0 opacity-10"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 400 400' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)'/%3E%3C/svg%3E")`,
        }}
      />
    </div>
  );
});

UltraMathBackground.displayName = 'UltraMathBackground';

// Add CSS animation for falling effect
const style = document.createElement('style');
style.textContent = `
  @keyframes fallDown {
    0% {
      transform: translateY(-100vh);
      opacity: 0;
    }
    10% {
      opacity: 1;
    }
    90% {
      opacity: 1;
    }
    100% {
      transform: translateY(100vh);
      opacity: 0;
    }
  }
`;
document.head.appendChild(style);
