import React from 'react';
import { siteData } from '../../config/siteData';

export const ProdukterPage: React.FC = () => {
  return (
    <div className="max-w-6xl mx-auto px-4 md:px-8 py-10 md:py-16 animate-in fade-in duration-300">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-10 lg:gap-16 items-start">
        
        {/* Left Column: Studio Photo with Cat matching screenshot #6 */}
        <div className="md:col-span-5 flex justify-center">
          <div className="relative group max-w-sm rounded-2xl overflow-hidden border border-neutral-800 bg-neutral-950 shadow-2xl">
            <img
              src={siteData.produkter.studioImage}
              alt="Fotostudio rigging"
              className="w-full h-auto object-cover group-hover:scale-102 transition-transform duration-500"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-60" />
            <div className="absolute bottom-3 right-4 text-xs text-neutral-400 font-light">
              SÆTERBØ FOTO Studio
            </div>
          </div>
        </div>

        {/* Right Column: Title and Content matching screenshot #6 */}
        <div className="md:col-span-7 space-y-6 font-sans">
          
          <h1 className="text-3xl md:text-4xl font-light text-white tracking-tight">
            {siteData.produkter.title}
          </h1>

          {/* Aktuelle oppdrag */}
          <div className="space-y-2">
            <h2 className="text-base md:text-lg text-gray-200 font-normal">
              {siteData.produkter.oppdragTitle}
            </h2>
            <ul className="space-y-1.5 text-gray-300 text-sm md:text-base font-light pl-2">
              {siteData.produkter.oppdragList.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="text-emerald-400 text-xs mt-1">▪</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Slik jobber jeg */}
          <div className="space-y-2 pt-1">
            <h2 className="text-base md:text-lg text-gray-200 font-normal">
              {siteData.produkter.slikJobberJegTitle}
            </h2>
            {siteData.produkter.slikJobberJegParagraphs.map((p, idx) => (
              <p key={idx} className="text-gray-300 text-sm md:text-base font-light leading-relaxed">
                {p}
              </p>
            ))}
          </div>

          {/* Enkeltbilder og print */}
          <div className="space-y-2 pt-1">
            <h2 className="text-base md:text-lg text-gray-200 font-normal">
              {siteData.produkter.enkeltbilderTitle}
            </h2>
            {siteData.produkter.enkeltbilderParagraphs.map((p, idx) => (
              <p key={idx} className="text-gray-300 text-sm md:text-base font-light leading-relaxed">
                {p}
              </p>
            ))}
          </div>

          {/* Footnote with Asplan Viak AS link */}
          <div className="pt-3 border-t border-neutral-900 text-xs md:text-sm text-gray-400 font-light">
            *Dronefoto utføres inntil videre gjennom{' '}
            <a
              href={siteData.meta.asplanViakUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-white underline underline-offset-4 decoration-emerald-500 hover:text-emerald-400 transition-colors font-normal"
            >
              Asplan Viak AS
            </a>
          </div>

        </div>

      </div>
    </div>
  );
};
