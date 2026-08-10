import React from 'react';

export const Logo: React.FC<{ className?: string }> = ({ className = "h-8 md:h-10 w-auto" }) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 520 140"
      fill="none"
      className={className}
      aria-label="laviso.no logo"
    >
      {/* Speed Lines on the left */}
      <g stroke="currentColor" strokeWidth="5" strokeLinecap="round">
        <line x1="8" y1="36" x2="38" y2="36" />
        <line x1="16" y1="56" x2="68" y2="56" />
        <line x1="8" y1="76" x2="68" y2="76" />
        <line x1="16" y1="96" x2="48" y2="96" />
        <line x1="36" y1="116" x2="48" y2="116" />
      </g>

      {/* Camera Body */}
      <g stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" fill="none">
        {/* Top shutter button */}
        <path d="M 62 26 L 76 26" strokeWidth="6" />
        {/* Viewfinder prism top */}
        <path d="M 86 36 L 98 18 L 132 18 L 144 36 Z" />
        {/* Camera Body Frame */}
        <rect x="68" y="36" width="108" height="82" rx="18" />
        {/* Flash Circle */}
        <circle cx="152" cy="54" r="5" fill="currentColor" stroke="none" />
        {/* Outer Lens Ring */}
        <circle cx="122" cy="77" r="32" strokeWidth="5" />
        {/* Inner Lens Ring */}
        <circle cx="122" cy="77" r="22" strokeWidth="4" />
        {/* Lens Reflection Arc */}
        <path d="M 108 70 A 16 16 0 0 1 122 63" strokeWidth="4" />
      </g>

      {/* Vertical Divider Line */}
      <line x1="200" y1="22" x2="200" y2="118" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />

      {/* Text: laviso.no */}
      <text
        x="220"
        y="94"
        fill="currentColor"
        fontFamily="system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
        fontWeight="300"
        fontSize="76"
        letterSpacing="-1"
      >
        laviso.no
      </text>
    </svg>
  );
};
