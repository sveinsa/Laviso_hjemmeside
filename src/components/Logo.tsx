import React from 'react';

export const Logo: React.FC<{ className?: string }> = ({ className = "h-8 md:h-10 w-auto" }) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 540 140"
      fill="none"
      className={className}
      aria-label="laviso.no logo"
    >
      {/* Motion / Speed Lines on left */}
      <g stroke="currentColor" strokeWidth="4.5" strokeLinecap="round">
        {/* Top line */}
        <line x1="12" y1="42" x2="42" y2="42" />
        {/* 2nd line */}
        <line x1="22" y1="62" x2="72" y2="62" />
        {/* 3rd line */}
        <line x1="12" y1="82" x2="72" y2="82" />
        {/* 4th line */}
        <line x1="28" y1="102" x2="55" y2="102" />
        {/* Bottom tiny dot/line */}
        <line x1="42" y1="120" x2="52" y2="120" />
      </g>

      {/* Camera Graphic */}
      <g stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" fill="none">
        {/* Top shutter button */}
        <path d="M 72 26 L 90 26" strokeWidth="5.5" />
        {/* Viewfinder prism top */}
        <path d="M 98 36 L 112 16 L 148 16 L 162 36 Z" />
        {/* Camera Outer Body */}
        <rect x="72" y="36" width="116" height="88" rx="20" />
        {/* Flash Circle */}
        <circle cx="164" cy="54" r="5" fill="currentColor" stroke="none" />
        {/* Outer Lens Ring */}
        <circle cx="130" cy="80" r="34" strokeWidth="4.5" />
        {/* Inner Lens Ring */}
        <circle cx="130" cy="80" r="23" strokeWidth="4" />
        {/* Lens Reflection Arc */}
        <path d="M 115 72 A 17 17 0 0 1 130 63" strokeWidth="3.5" />
      </g>

      {/* Vertical Divider Line */}
      <line x1="214" y1="20" x2="214" y2="124" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" />

      {/* Text: laviso.no */}
      <text
        x="235"
        y="98"
        fill="currentColor"
        fontFamily="Outfit, 'Plus Jakarta Sans', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
        fontWeight="300"
        fontSize="82"
        letterSpacing="-1.5px"
      >
        laviso.no
      </text>
    </svg>
  );
};

