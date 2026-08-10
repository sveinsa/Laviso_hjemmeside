import React from 'react';
import { siteData } from '../config/siteData';

export const Footer: React.FC = () => {
  return (
    <footer className="w-full bg-black py-16 px-4 border-t border-neutral-900 mt-20 text-center">
      <div className="max-w-xl mx-auto space-y-6 text-white font-sans">
        
        {/* Updated Date */}
        <p className="text-gray-300 text-lg tracking-wide font-light">
          Oppdatert {siteData.meta.updatedDate}
        </p>

        {/* Foretak details */}
        <div className="space-y-2 pt-2">
          <p className="text-gray-200 text-xl md:text-2xl font-light tracking-normal">
            {siteData.meta.siteName} tilhører enkeltpersonforetak
          </p>
          <p className="text-white text-2xl md:text-3xl font-normal tracking-wide uppercase">
            {siteData.meta.foretak}
          </p>
          <p className="text-gray-300 text-lg md:text-xl font-light">
            org. nr. {siteData.meta.orgNr}
          </p>
        </div>

        {/* Instagram Icon */}
        <div className="pt-6 flex justify-center">
          <a
            href={siteData.meta.instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Instagram @laviso.no"
            className="group transition-transform hover:scale-105 inline-block focus:outline-none"
          >
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-amber-400 via-rose-500 to-purple-600 p-[3px] shadow-lg">
              <div className="w-full h-full bg-black rounded-[13px] flex items-center justify-center">
                <svg
                  className="w-8 h-8 text-white group-hover:text-rose-400 transition-colors"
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
