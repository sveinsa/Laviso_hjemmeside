import React, { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight, Play, Pause, Code, ExternalLink } from 'lucide-react';
import { siteData } from '../../config/siteData';

interface StartPageProps {
  onNavigateToContact: () => void;
}

export const StartPage: React.FC<StartPageProps> = ({ onNavigateToContact }) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [useIframeEmbed, setUseIframeEmbed] = useState(false);

  const slides = siteData.start.carouselImages;

  useEffect(() => {
    if (!isPlaying || useIframeEmbed) return;
    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % slides.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [isPlaying, useIframeEmbed, slides.length]);

  const handlePrev = () => {
    setCurrentIndex((prev) => (prev - 1 + slides.length) % slides.length);
  };

  const handleNext = () => {
    setCurrentIndex((prev) => (prev + 1) % slides.length);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-10 animate-in fade-in duration-300">
      
      {/* Top Header Text matching Screenshot #7 */}
      <div className="text-center space-y-3 max-w-3xl mx-auto font-sans">
        <h1 className="text-xl md:text-2xl text-gray-200 font-light tracking-wide leading-relaxed">
          {siteData.start.headingLine1}
        </h1>
        <p className="text-lg md:text-xl text-gray-300 font-light">
          {siteData.start.headingLine2}
        </p>
        <p className="text-lg md:text-xl text-gray-200 font-light pt-1">
          {siteData.start.headingLine3Prefix}
          <button
            onClick={onNavigateToContact}
            className="underline underline-offset-4 decoration-emerald-500 hover:text-emerald-400 font-normal transition-colors focus:outline-none"
          >
            {siteData.start.linkText}
          </button>
          {siteData.start.headingLine3Suffix}
        </p>
      </div>

      {/* Main Feature Image Carousel */}
      <div className="relative max-w-2xl mx-auto bg-black rounded-3xl overflow-hidden border border-neutral-900 shadow-2xl">
        
        {/* Top Right Controls Overlay matching screenshot #7: < /> and Pause/Play */}
        <div className="absolute top-4 right-4 z-20 flex items-center gap-2 bg-black/60 backdrop-blur-md px-3 py-1.5 rounded-full border border-neutral-800">
          <button
            onClick={() => setUseIframeEmbed(!useIframeEmbed)}
            title={useIframeEmbed ? "Vis interaktiv karusell" : "Vis GitHub Pages iframe embed"}
            className={`p-1 rounded-full transition-colors ${
              useIframeEmbed ? 'text-emerald-400' : 'text-neutral-400 hover:text-white'
            }`}
          >
            <Code className="w-4 h-4" />
          </button>
          <button
            onClick={() => setIsPlaying(!isPlaying)}
            title={isPlaying ? "Pausesidevisning" : "Spill av sidevisning"}
            className="text-neutral-400 hover:text-white p-1 rounded-full transition-colors"
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          </button>
        </div>

        {/* Carousel Content */}
        {useIframeEmbed ? (
          <div className="w-full h-[650px] relative bg-neutral-950 flex flex-col">
            <iframe
              src={siteData.meta.externalCarouselUrl}
              title="Laviso Galleri Forside Embed"
              className="w-full h-full border-0"
              loading="lazy"
            />
            <div className="p-3 bg-neutral-900 border-t border-neutral-800 text-center text-xs text-neutral-400 flex items-center justify-center gap-2">
              <span>Viser direkte fra GitHub Pages repository</span>
              <a
                href={siteData.meta.externalCarouselUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-emerald-400 hover:underline flex items-center gap-1"
              >
                Åpne eksternt <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        ) : (
          <div className="relative flex flex-col items-center">
            
            {/* Image Slide */}
            <div className="relative w-full h-[580px] sm:h-[650px] bg-black flex items-center justify-center overflow-hidden">
              <img
                src={slides[currentIndex].url}
                alt={slides[currentIndex].caption}
                className="w-full h-full object-cover transition-opacity duration-500 animate-in fade-in"
              />

              {/* Left Arrow Button */}
              <button
                onClick={handlePrev}
                aria-label="Forrige bilde"
                className="absolute left-4 top-1/2 -translate-y-1/2 z-10 w-11 h-11 rounded-full bg-black/60 hover:bg-black/90 text-white flex items-center justify-center border border-neutral-800 hover:border-emerald-500/50 transition-all focus:outline-none"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>

              {/* Right Arrow Button */}
              <button
                onClick={handleNext}
                aria-label="Neste bilde"
                className="absolute right-4 top-1/2 -translate-y-1/2 z-10 w-11 h-11 rounded-full bg-black/60 hover:bg-black/90 text-white flex items-center justify-center border border-neutral-800 hover:border-emerald-500/50 transition-all focus:outline-none"
              >
                <ChevronRight className="w-6 h-6" />
              </button>

              {/* Watermark Overlay */}
              <div className="absolute bottom-12 right-6 text-white/50 text-sm font-sans tracking-wide pointer-events-none drop-shadow">
                laviso.no
              </div>
            </div>

            {/* Pagination Dots Container matching screenshot #7 */}
            <div className="w-full py-4 bg-black/90 flex flex-col items-center justify-center gap-2 border-t border-neutral-900">
              <div className="flex items-center gap-2">
                {slides.map((_, idx) => (
                  <button
                    key={idx}
                    onClick={() => setCurrentIndex(idx)}
                    aria-label={`Gå til lysbilde ${idx + 1}`}
                    className={`h-2.5 rounded-full transition-all duration-300 ${
                      idx === currentIndex ? 'w-8 bg-[#3fb950]' : 'w-2.5 bg-neutral-700 hover:bg-neutral-500'
                    }`}
                  />
                ))}
              </div>
              <p className="text-xs text-neutral-400 font-light mt-1">
                {slides[currentIndex].caption}
              </p>
            </div>

          </div>
        )}

      </div>

    </div>
  );
};
