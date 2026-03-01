/**
 * AnimatedBackground — Global animated blue/green gradient color wash.
 * Fixed full-viewport layer, renders behind all content.
 * Colors: #2563eb, #1e40af, #10b981, #059669
 *
 * Usage: Drop once at the App root level. No props needed.
 */
export function AnimatedBackground() {
  return (
    <div
      className="fixed inset-0 overflow-hidden pointer-events-none"
      style={{
        zIndex: 0,
        background:
          'linear-gradient(160deg, rgba(30,64,175,0.07) 0%, rgba(37,99,235,0.10) 30%, rgba(5,150,105,0.08) 55%, rgba(16,185,129,0.10) 100%)',
      }}
      aria-hidden="true"
    >
      {/* Blue blob — top-left */}
      <div
        className="absolute -top-40 -left-40 w-175 h-175 rounded-full animate-float"
        style={{
          background: 'radial-gradient(circle, rgba(37,99,235,0.22), transparent 70%)',
          filter: 'blur(90px)',
        }}
      />
      {/* Green blob — bottom-right */}
      <div
        className="absolute -bottom-48 -right-48 w-200 h-200 rounded-full animate-float"
        style={{
          background: 'radial-gradient(circle, rgba(16,185,129,0.20), transparent 70%)',
          filter: 'blur(100px)',
          animationDelay: '3s',
        }}
      />
      {/* Dark-blue blob — mid-right */}
      <div
        className="absolute rounded-full animate-float"
        style={{
          top: '35%',
          right: '10%',
          width: '550px',
          height: '550px',
          background: 'radial-gradient(circle, rgba(30,64,175,0.16), transparent 70%)',
          filter: 'blur(85px)',
          animationDelay: '6s',
        }}
      />
      {/* Emerald blob — lower-left */}
      <div
        className="absolute rounded-full animate-float"
        style={{
          top: '65%',
          left: '15%',
          width: '500px',
          height: '500px',
          background: 'radial-gradient(circle, rgba(5,150,105,0.16), transparent 70%)',
          filter: 'blur(80px)',
          animationDelay: '9s',
        }}
      />
    </div>
  );
}
