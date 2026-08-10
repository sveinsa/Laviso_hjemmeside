import React, { useEffect } from 'react';
import { X, ChevronLeft, ChevronRight } from 'lucide-react';
import { GalleryItem } from '../config/siteData';

interface GalleryLightboxProps {
  item: GalleryItem | null;
  items: GalleryItem[];
  onClose: () => void;
  onNavigate: (newItem: GalleryItem) => void;
}

export const GalleryLightbox: React.FC<GalleryLightboxProps> = ({
  item,
  items,
  onClose,
  onNavigate,
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!item) return;
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') handlePrev();
      if (e.key === 'ArrowRight') handleNext();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [item, items]);

  if (!item) return null;

  const currentIndex = items.findIndex((i) => i.id === item.id);

  const handlePrev = () => {
    const prevIdx = (currentIndex - 1 + items.length) % items.length;
    onNavigate(items[prevIdx]);
  };

  const handleNext = () => {
    const nextIdx = (currentIndex + 1) % items.length;
    onNavigate(items[nextIdx]);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/95 backdrop-blur-md flex flex-col justify-between p-4 md:p-8 animate-in fade-in duration-200">
      
      {/* Top bar */}
      <div className="flex items-center justify-between text-white z-10">
        <div>
          <span className="text-emerald-400 text-xs uppercase tracking-wider font-semibold">
            {item.category}
          </span>
          <h3 className="text-lg md:text-xl font-light text-neutral-200">{item.title}</h3>
        </div>
        <button
          onClick={onClose}
          className="p-2 rounded-full bg-neutral-900/80 hover:bg-neutral-800 text-white transition-colors focus:outline-none"
          aria-label="Lukk"
        >
          <X className="w-6 h-6" />
        </button>
      </div>

      {/* Main Image View */}
      <div className="relative flex-1 flex items-center justify-center my-4 overflow-hidden">
        {/* Prev Arrow */}
        <button
          onClick={handlePrev}
          className="absolute left-2 md:left-6 z-10 p-3 rounded-full bg-neutral-900/80 hover:bg-black text-white hover:text-emerald-400 transition-colors focus:outline-none"
          aria-label="Forrige bilde"
        >
          <ChevronLeft className="w-8 h-8" />
        </button>

        {/* Photo Container */}
        <div className="relative max-h-full max-w-full flex items-center justify-center">
          <img
            src={item.imageUrl}
            alt={item.title}
            className="max-h-[80vh] max-w-[90vw] object-contain rounded-xl shadow-2xl border border-neutral-900"
          />
          {/* Subtle Watermark Overlay matching screenshot */}
          <span className="absolute bottom-4 right-6 text-white/50 text-sm font-sans tracking-wide pointer-events-none drop-shadow-md">
            {item.watermark || 'laviso.no'}
          </span>
        </div>

        {/* Next Arrow */}
        <button
          onClick={handleNext}
          className="absolute right-2 md:right-6 z-10 p-3 rounded-full bg-neutral-900/80 hover:bg-black text-white hover:text-emerald-400 transition-colors focus:outline-none"
          aria-label="Neste bilde"
        >
          <ChevronRight className="w-8 h-8" />
        </button>
      </div>

      {/* Bottom Counter */}
      <div className="text-center text-neutral-500 text-sm">
        {currentIndex + 1} / {items.length}
      </div>

    </div>
  );
};
