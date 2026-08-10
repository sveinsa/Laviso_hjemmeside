import React, { useState } from 'react';
import { ExternalLink, Code, Maximize2 } from 'lucide-react';
import { siteData, GalleryItem } from '../../config/siteData';

interface GalleriPageProps {
  onOpenLightbox: (item: GalleryItem, filteredList: GalleryItem[]) => void;
}

export const GalleriPage: React.FC<GalleriPageProps> = ({ onOpenLightbox }) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('alle');
  const [useIframeEmbed, setUseIframeEmbed] = useState<boolean>(false);

  const categories = siteData.galleri.categories;
  const allItems = siteData.galleri.items;

  const filteredItems = selectedCategory === 'alle'
    ? allItems
    : allItems.filter((i) => i.category === selectedCategory);

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-8 py-8 space-y-8 animate-in fade-in duration-300">
      
      {/* Top Controls: Category Filter Badges & Embed Toggle */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-neutral-900 pb-6">
        
        {/* Category Pills matching screenshot #5 */}
        <div className="flex flex-wrap items-center gap-2.5">
          {categories.map((cat) => {
            const isActive = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-4 py-2 rounded-full text-sm font-medium transition-all duration-200 flex items-center gap-2 focus:outline-none ${
                  isActive
                    ? 'bg-neutral-900 text-white border-2 border-[#3fb950] shadow-md'
                    : 'bg-neutral-900/60 hover:bg-neutral-800 text-neutral-400 hover:text-white border border-neutral-800'
                }`}
              >
                <span>{cat.label}</span>
                <span
                  className={`text-xs px-2 py-0.5 rounded-full ${
                    isActive ? 'bg-[#3fb950] text-black font-bold' : 'bg-neutral-800 text-neutral-400'
                  }`}
                >
                  {cat.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Iframe Embed Toggle */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => setUseIframeEmbed(!useIframeEmbed)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors flex items-center gap-2 ${
              useIframeEmbed
                ? 'bg-emerald-950 text-emerald-300 border-emerald-500'
                : 'bg-neutral-900 text-neutral-400 border-neutral-800 hover:text-white'
            }`}
          >
            <Code className="w-3.5 h-3.5" />
            <span>{useIframeEmbed ? "Vis rutenett" : "Vis GitHub Pages iframe"}</span>
          </button>
        </div>

      </div>

      {/* Main Gallery Display */}
      {useIframeEmbed ? (
        <div className="w-full h-[800px] rounded-2xl overflow-hidden border border-neutral-800 bg-neutral-950 flex flex-col shadow-2xl">
          <iframe
            src={siteData.meta.externalGalleryUrl}
            title="Laviso Galleri Embed"
            className="w-full h-full border-0"
            loading="lazy"
          />
          <div className="p-3 bg-neutral-900 border-t border-neutral-800 text-center text-xs text-neutral-400 flex items-center justify-center gap-2">
            <span>Viser eksternt galleri fra sveinsa.github.io/Galleri/</span>
            <a
              href={siteData.meta.externalGalleryUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-emerald-400 hover:underline flex items-center gap-1"
            >
              Åpne i ny fane <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredItems.map((item) => (
            <div
              key={item.id}
              onClick={() => onOpenLightbox(item, filteredItems)}
              className="group relative rounded-2xl overflow-hidden bg-neutral-900 border border-neutral-850 hover:border-emerald-500/50 transition-all duration-300 cursor-pointer shadow-lg hover:shadow-2xl"
            >
              {/* Photo */}
              <div className="relative aspect-[3/4] overflow-hidden bg-neutral-950">
                <img
                  src={item.imageUrl}
                  alt={item.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  loading="lazy"
                />
                
                {/* Dark Gradient Overlay */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent opacity-80 group-hover:opacity-60 transition-opacity" />

                {/* Hover Maximize Icon */}
                <div className="absolute top-4 right-4 p-2 rounded-full bg-black/60 backdrop-blur-sm text-white opacity-0 group-hover:opacity-100 transition-opacity">
                  <Maximize2 className="w-4 h-4" />
                </div>

                {/* Bottom Watermark Overlay matching screenshot #5 */}
                <div className="absolute bottom-3 right-4 text-white/50 text-xs font-sans tracking-wide pointer-events-none drop-shadow">
                  {item.watermark || 'laviso.no'}
                </div>

                {/* Bottom Title on Hover */}
                <div className="absolute bottom-3 left-4 right-16">
                  <span className="text-[10px] uppercase tracking-wider text-emerald-400 font-semibold block">
                    {item.category}
                  </span>
                  <p className="text-sm font-light text-white truncate drop-shadow">
                    {item.title}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

    </div>
  );
};
