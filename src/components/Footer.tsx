import React from 'react';
import { siteData } from '../config/siteData';

export const Footer: React.FC = () => {
  return (
    <footer className="w-full bg-black py-10 px-4 border-t border-neutral-900 mt-12 text-center">
      <div className="max-w-md mx-auto space-y-4 text-white font-sans">
        
        {/* Updated Date */}
        <p className="text-neutral-400 text-xs md:text-sm tracking-wide font-light">
          Oppdatert {siteData.meta.updatedDate}
        </p>

        {/* Foretak details */}
        <div className="space-y-1 pt-1">
          <p className="text-neutral-300 text-sm md:text-base font-light tracking-normal">
            {siteData.meta.siteName} tilhører enkeltpersonforetak
          </p>
          <p className="text-white text-base md:text-lg font-normal tracking-wider uppercase">
            {siteData.meta.foretak}
          </p>
          <p className="text-neutral-400 text-xs md:text-sm font-light">
            org. nr. {siteData.meta.orgNr}
          </p>
        </div>

        {/* Instagram Icon */}
        <div className="pt-3 flex justify-center">
          <a
            href={siteData.meta.instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Instagram @laviso.no"
            className="group transition-transform hover:scale-105 inline-block focus:outline-none"
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-400 via-rose-500 to-purple-600 p-[2px] shadow-md">
              <div className="w-full h-full bg-black rounded-[10px] flex items-center justify-center">
                <svg
                  className="w-5 h-5 text-white group-hover:text-rose-400 transition-colors"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect x="2" y="2" width="20" height="20" rx="5" ry="5"></rect>
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path>
                  <line x1="17.5" y1="6.5" x2="17.51" y2="6.5"></line>
                </svg>
              </div>
            </div>
          </a>
        </div>

      </div>
    </footer>
  );
};
