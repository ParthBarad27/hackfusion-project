import { memo } from 'react';

/**
 * MedicinesBackground - Premium medicines-focused background
 * with popular medicine names and pharmacy-related content
 */
export const MedicinesBackground = memo(({ intensity = 'medium' }) => {
  const intensityConfig = {
    low: { opacity: 0.25, count: 12 },
    medium: { opacity: 0.35, count: 20 },
    high: { opacity: 0.5, count: 30 },
  };

  const config = intensityConfig[intensity] || intensityConfig.medium;

  // Popular medicines and pharmacy terms
  const medicines = [
    '💊 Paracetamol',
    '💉 Aspirin',
    '🩹 Amoxicillin',
    '💊 Ibuprofen',
    '💉 Metformin',
    '🩹 Azithromycin',
    '💊 Amlodipine',
    '💉 Lisinopril',
    '🩹 Atorvastatin',
    '💊 Omeprazole',
    '💉 Cetirizine',
    '🩹 Ranitidine',
    '💊 Vitamins',
    '💉 Antibiotic',
    '🩹 Painkiller',
    '💊 Calcium',
    '💉 Iron Supplement',
    '🩹 Multivitamin',
    '💊 CBD Oil',
    '💉 Probiotics',
    '🩹 Glucosamine',
    '💊 Omega-3',
    '💉 Turmeric',
    '🩹 Antacid',
    '💊 Decongestant',
    '💉 Antiseptic',
    '🩹 Antihistamine',
    '💊 Analgesic',
    '💉 Antifungal',
    '🩹 Vaccine',
  ];

  const premiumTerms = [
    '🏥 Premium Care',
    '⭐ Quality Medicines',
    '🚀 Fast Delivery',
    '🛡️ Safety First',
    '💯 Trusted Pharmacy',
    '🎯 Expert Care',
    '📦 Secure Packaging',
  ];

  const allContent = [...medicines, ...premiumTerms];

  return (
    <div className="absolute inset-0 overflow-hidden">
      {/* Primary gradient background with brand colors */}
      <div className="absolute inset-0 bg-gradient-to-br from-brand.green/15 via-brand.blue/15 to-brand.blueLight/15" />
      
      {/* Animated gradient overlays */}
      <div className="absolute inset-0">
        <div className="absolute top-0 left-0 w-full h-1/2 bg-gradient-to-b from-brand.green/8 to-transparent animate-pulse" style={{ animationDuration: '4s' }} />
        <div className="absolute bottom-0 right-0 w-full h-1/2 bg-gradient-to-t from-brand.blue/8 to-transparent animate-pulse" style={{ animationDuration: '5s', animationDelay: '1s' }} />
      </div>

      {/* Grid pattern */}
      <svg className="absolute inset-0 w-full h-full" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern id="medicines-grid" width="50" height="50" patternUnits="userSpaceOnUse">
            <path
              d="M 50 0 L 0 0 0 50"
              fill="none"
              stroke="rgba(156, 240, 106, 0.08)"
              strokeWidth="0.5"
            />
          </pattern>
          <linearGradient id="medicines-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="rgba(156, 240, 106, 0.15)" />
            <stop offset="50%" stopColor="rgba(12, 69, 179, 0.15)" />
            <stop offset="100%" stopColor="rgba(17, 124, 236, 0.15)" />
          </linearGradient>
        </defs>
        <rect width="100%" height="100%" fill="url(#medicines-grid)" opacity={config.opacity * 0.6} />
      </svg>

      {/* Animated medicines and premium terms */}
      <div className="absolute inset-0 flex flex-wrap items-center justify-center gap-8 p-8">
        {allContent.slice(0, config.count).map((content, index) => {
          const randomX = Math.random() * 100;
          const randomY = Math.random() * 100;
          const randomDelay = Math.random() * 5;
          const randomDuration = 20 + Math.random() * 30;
          const randomSize = 0.9 + Math.random() * 0.5;

          return (
            <div
              key={index}
              className="absolute select-none pointer-events-none font-medium animate-float"
              style={{
                left: `${randomX}%`,
                top: `${randomY}%`,
                fontSize: `${randomSize}rem`,
                color: index % 3 === 0 
                  ? 'rgba(156, 240, 106, 0.5)' 
                  : index % 3 === 1 
                    ? 'rgba(12, 69, 179, 0.5)' 
                    : 'rgba(17, 124, 236, 0.5)',
                textShadow: '0 0 15px rgba(156, 240, 106, 0.2)',
                animationDelay: `${randomDelay}s`,
                animationDuration: `${randomDuration}s`,
                transform: `rotate(${Math.random() * 20 - 10}deg)`,
              }}
            >
              {content}
            </div>
          );
        })}
      </div>

      {/* Animated particles/dots */}
      <div className="absolute inset-0">
        {Array.from({ length: 20 }).map((_, i) => {
          const randomX = Math.random() * 100;
          const randomY = Math.random() * 100;
          const randomDelay = Math.random() * 3;
          const randomSize = 2 + Math.random() * 5;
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
                  ? 'radial-gradient(circle, rgba(156, 240, 106, 0.5) 0%, transparent 70%)'
                  : 'radial-gradient(circle, rgba(12, 69, 179, 0.5) 0%, transparent 70%)',
                boxShadow: i % 2 === 0 
                  ? '0 0 15px rgba(156, 240, 106, 0.3)' 
                  : '0 0 15px rgba(12, 69, 179, 0.3)',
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
            background: 'radial-gradient(circle, rgba(156, 240, 106, 0.12) 0%, transparent 70%)',
            top: '10%',
            left: '10%',
            animationDuration: '25s',
          }}
        />
        <div 
          className="absolute w-80 h-80 rounded-full blur-3xl animate-float"
          style={{
            background: 'radial-gradient(circle, rgba(12, 69, 179, 0.12) 0%, transparent 70%)',
            bottom: '10%',
            right: '10%',
            animationDuration: '30s',
            animationDelay: '2s',
          }}
        />
        <div 
          className="absolute w-64 h-64 rounded-full blur-3xl animate-float"
          style={{
            background: 'radial-gradient(circle, rgba(17, 124, 236, 0.1) 0%, transparent 70%)',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            animationDuration: '35s',
            animationDelay: '4s',
          }}
        />
      </div>

      {/* Floating medicine icons effect */}
      <div className="absolute inset-0 pointer-events-none">
        {Array.from({ length: 12 }).map((_, i) => (
          <div
            key={`float-${i}`}
            className="absolute text-3xl animate-float"
            style={{
              left: `${(i * 8) + 2}%`,
              top: `-${Math.random() * 15}%`,
              opacity: 0.15,
              animationDuration: `${8 + Math.random() * 12}s`,
              animationDelay: `${Math.random() * 4}s`,
              fontSize: `${2 + Math.random() * 1.5}rem`,
            }}
          >
            {['💊', '💉', '🩹', '⚕️', '🏥'][i % 5]}
          </div>
        ))}
      </div>

      {/* Subtle noise texture overlay */}
      <div 
        className="absolute inset-0 opacity-5"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 400 400' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)'/%3E%3C/svg%3E")`,
        }}
      />
    </div>
  );
});

MedicinesBackground.displayName = 'MedicinesBackground';

// Add CSS animation for floating effect (shared with other components)
const style = document.createElement('style');
style.textContent = `
  @keyframes floatMedicines {
    0%, 100% {
      transform: translateY(0px) rotate(0deg);
    }
    50% {
      transform: translateY(-20px) rotate(5deg);
    }
  }
`;
if (!document.getElementById('medicines-animations')) {
  style.id = 'medicines-animations';
  document.head.appendChild(style);
}
