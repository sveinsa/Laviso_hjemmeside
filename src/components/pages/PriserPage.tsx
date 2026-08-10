import React from 'react';
import { siteData } from '../../config/siteData';

export const PriserPage: React.FC = () => {
  return (
    <div className="max-w-6xl mx-auto px-4 md:px-8 py-10 md:py-16 animate-in fade-in duration-300">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-10 lg:gap-16 items-start">
        
        {/* Left Column: Highlight Image matching screenshot #4 */}
        <div className="md:col-span-5 flex justify-center">
          <div className="relative group max-w-sm rounded-2xl overflow-hidden border border-neutral-800 bg-neutral-950 shadow-2xl">
            <img
              src={siteData.priser.highlightImage}
              alt="Svevende konfirmant på sykkel"
              className="w-full h-auto object-cover group-hover:scale-102 transition-transform duration-500"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-60" />
            <div className="absolute bottom-3 right-4 text-xs text-neutral-400 font-light">
              Nilsbyen, Trondheim
            </div>
          </div>
        </div>

        {/* Right Column: Pricing Content matching screenshot #4 */}
        <div className="md:col-span-7 space-y-6 font-sans">
          
          <h1 className="text-3xl md:text-4xl font-light text-white tracking-tight">
            {siteData.priser.title}
          </h1>

          {/* Timepris */}
          <div className="space-y-1">
            <h2 className="text-base md:text-lg text-gray-200 font-normal">
              {siteData.priser.hourlyRateTitle}
            </h2>
            <p className="text-lg md:text-xl text-white font-normal">
              {siteData.priser.hourlyRate}
            </p>
          </div>

          {/* Priseksempel */}
          <div className="space-y-2 pt-1">
            <h2 className="text-base md:text-lg text-gray-200 font-normal">
              {siteData.priser.exampleTitle}
            </h2>
            <p className="text-gray-300 text-sm md:text-base font-light leading-relaxed">
              {siteData.priser.exampleDescription}
            </p>

            <ul className="space-y-1 text-gray-300 text-sm md:text-base font-light pl-2">
              {siteData.priser.exampleBreakdown.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>

            <p className="text-gray-100 text-base md:text-lg font-normal pt-1">
              {siteData.priser.exampleTotal}
            </p>
          </div>

          {/* Delivery Note */}
          <p className="text-gray-300 text-sm md:text-base font-light leading-relaxed">
            {siteData.priser.deliveryNote}
          </p>

          {/* Fornøydgaranti in bright green text matching screenshot #4 */}
          <div className="space-y-1 pt-2">
            <h2 className="text-base md:text-lg text-[#3fb950] font-medium">
              {siteData.priser.guaranteeTitle}
            </h2>
            <p className="text-[#3fb950] text-sm md:text-base font-light leading-relaxed">
              {siteData.priser.guaranteeText}
            </p>
          </div>

        </div>

      </div>
    </div>
  );
};
