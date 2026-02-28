import React, { useMemo } from 'react';

/**
 * Mathematical Background Component
 * Displays floating mathematical formulas and shapes with interactive animations
 * Creates a futuristic, minimal design aesthetic
 */
export function MathBackground({ className = '', intensity = 'medium' }) {
  const formulas = useMemo(
    () => [
      '∫ f(x)dx',
      '∑ x²',
      'e^(iπ)+1=0',
      '√x²+y²',
      'Δf = lim(h→0)',
      '∂u/∂t = α∇²u',
      'P(A∩B) = P(A)·P(B)',
      '∇·E = ρ/ε₀',
      'F = ma',
      '℃ ↔ ℉',
      'π ≈ 3.14159',
      'φ = (1+√5)/2',
      '∂²u/∂t² = c²∇²u',
      'H = -∑ p log p',
      'E = mc²',
    ],
    [],
  );

  const intensityMap = {
    low: { opacity: 0.03, scale: 0.8 },
    medium: { opacity: 0.05, scale: 1 },
    high: { opacity: 0.08, scale: 1.2 },
  };

  const config = intensityMap[intensity] || intensityMap.medium;

  return (
    <div className={`relative overflow-hidden ${className}`}>
      {/* Animated gradient background */}
      <div className="absolute inset-0 bg-gradient-to-br from-brand.white via-brand.blue/3 to-brand.green/3 animate-fadeIn" />

      {/* Grid pattern overlay */}
      <svg className="absolute inset-0 h-full w-full opacity-[0.02]">
        <defs>
          <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M 40 0 L 0 0 0 40" fill="none" stroke="currentColor" strokeWidth="0.5" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#grid)" className="text-brand.blue" />
      </svg>

      {/* Floating formulas with staggered animation */}
      <svg className="absolute inset-0 h-full w-full overflow-visible" preserveAspectRatio="xMidYMid slice">
        <defs>
          <filter id="glow">
            <feGaussianBlur stdDeviation="2" result="coloredBlur" />
            <feMerge>
              <feMergeNode in="coloredBlur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        {formulas.map((formula, i) => {
          const x = (i * 17) % 100;
          const y = (i * 23) % 100;
          const delay = i * 0.3;
          const duration = 20 + (i % 5) * 5;
          const rotation = (i * 45) % 360;

          return (
            <g
              key={`${formula}-${i}`}
              filter="url(#glow)"
              style={{
                animation: `float ${duration}s ease-in-out ${delay}s infinite`,
              }}
            >
              <text
                x={`${x}%`}
                y={`${y}%`}
                fontSize="18"
                fill="#9cf06a"
                opacity={config.opacity}
                fontFamily="monospace"
                fontWeight="500"
                textAnchor="middle"
                style={{
                  transform: `scale(${config.scale}) rotate(${rotation}deg)`,
                  transformBox: 'fill-box',
                  transformOrigin: 'center',
                  filter: 'drop-shadow(0 0 8px rgba(156, 240, 106, 0.3))',
                }}
              >
                {formula}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Animated geometric shapes */}
      <div className="pointer-events-none absolute inset-0">
        {/* Rotating circles */}
        {[...Array(4)].map((_, i) => (
          <div
            key={`circle-${i}`}
            className="absolute rounded-full border border-brand.green/20"
            style={{
              width: `${200 + i * 150}px`,
              height: `${200 + i * 150}px`,
              left: `${-50 + i * 20}%`,
              top: `${-50 + i * 15}%`,
              animation: `spin ${20 + i * 8}s linear infinite`,
              opacity: 0.1,
            }}
          />
        ))}

        {/* Pulsing dots */}
        {[...Array(6)].map((_, i) => (
          <div
            key={`dot-${i}`}
            className="absolute h-2 w-2 rounded-full bg-brand.blueLight"
            style={{
              left: `${15 + (i % 3) * 40}%`,
              top: `${20 + Math.floor(i / 3) * 40}%`,
              animation: `pulse ${2 + i * 0.3}s ease-in-out infinite`,
              opacity: 0.3,
            }}
          />
        ))}

        {/* Gradient line accent */}
        <svg className="absolute inset-0 h-full w-full" preserveAspectRatio="none">
          <defs>
            <linearGradient id="lineGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#9cf06a" stopOpacity="0" />
              <stop offset="50%" stopColor="#0c45b3" stopOpacity="0.1" />
              <stop offset="100%" stopColor="#117cec" stopOpacity="0" />
            </linearGradient>
          </defs>
          <line x1="0" y1="0" x2="100%" y2="100%" stroke="url(#lineGrad)" strokeWidth="2" />
        </svg>
      </div>

      {/* Styles for animations */}
      <style>{`
        @keyframes float {
          0%, 100% { 
            transform: translateY(0px) translateX(0px);
            opacity: ${config.opacity};
          }
          33% { 
            transform: translateY(-30px) translateX(15px);
            opacity: ${config.opacity * 1.5};
          }
          66% { 
            transform: translateY(20px) translateX(-15px);
            opacity: ${config.opacity * 1.2};
          }
        }
        
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        
        @keyframes pulse {
          0%, 100% { 
            transform: scale(1);
            opacity: 0.3;
          }
          50% { 
            transform: scale(1.5);
            opacity: 0.6;
          }
        }
      `}</style>
    </div>
  );
}
