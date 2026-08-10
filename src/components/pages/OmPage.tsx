import React from 'react';
import { siteData } from '../../config/siteData';

export const OmPage: React.FC = () => {
  return (
    <div className="max-w-6xl mx-auto px-4 md:px-8 py-10 md:py-16 animate-in fade-in duration-300">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-10 lg:gap-16 items-center">
        
        {/* Left Side: Photographer Photo matching screenshot #1 */}
        <div className="md:col-span-5 flex justify-center">
          <div className="relative group max-w-sm rounded-2xl overflow-hidden border border-neutral-800 bg-neutral-950 shadow-2xl">
            <img
              src={siteData.om.photographerImage}
              alt="Svein Sæterbø - Fotograf"
              className="w-full h-auto object-cover grayscale contrast-110 group-hover:scale-102 transition-transform duration-500"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-80" />
            <div className="absolute bottom-4 left-4 right-4 text-center">
              <span className="text-xs uppercase tracking-widest text-emerald-400 font-semibold">
                Svein Sæterbø
              </span>
              <p className="text-xs text-neutral-400 mt-0.5">SÆTERBØ FOTO / laviso.no</p>
            </div>
          </div>
        </div>

        {/* Right Side: Title & Paragraphs matching screenshot #1 */}
        <div className="md:col-span-7 space-y-8 font-sans">
          <h1 className="text-4xl md:text-5xl font-light text-white tracking-tight">
            {siteData.om.title}
          </h1>

          <div className="space-y-6 text-neutral-200 text-lg md:text-xl font-light leading-relaxed">
            {siteData.om.paragraphs.map((p, idx) => (
              <p key={idx} className="text-gray-200">
                {p}
              </p>
            ))}
          </div>
        </div>

      </div>
    </div>
  );
};
