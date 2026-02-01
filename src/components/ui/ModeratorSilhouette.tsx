export function ModeratorSilhouette() {
  return (
    <div className="relative w-32 h-32 overflow-hidden bg-gradient-to-br from-indigo-500 to-purple-600 rounded-full shadow-lg">
      {/* Abstract geometric pattern - clearly non-human, AI-themed */}
      <svg
        className="absolute inset-0 w-full h-full"
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Central eye/sensor - AI presence indicator */}
        <circle cx="50" cy="40" r="12" fill="white" fillOpacity="0.9" />
        <circle cx="50" cy="40" r="6" fill="#4F46E5" />

        {/* Geometric body - triangular, non-human */}
        <path
          d="M50 58 L25 90 L75 90 Z"
          fill="white"
          fillOpacity="0.8"
        />

        {/* Side sensors/indicators */}
        <circle cx="30" cy="35" r="4" fill="white" fillOpacity="0.5" />
        <circle cx="70" cy="35" r="4" fill="white" fillOpacity="0.5" />

        {/* Connection lines - circuit-like */}
        <line x1="34" y1="35" x2="44" y2="40" stroke="white" strokeOpacity="0.4" strokeWidth="1" />
        <line x1="66" y1="35" x2="56" y2="40" stroke="white" strokeOpacity="0.4" strokeWidth="1" />
      </svg>

      {/* Subtle pulse animation ring */}
      <div className="absolute inset-0 rounded-full border-2 border-white/20 animate-ping" style={{ animationDuration: '3s' }} />
    </div>
  );
}
