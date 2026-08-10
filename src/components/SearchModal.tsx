import React, { useState } from 'react';
import { Search, X, ArrowRight } from 'lucide-react';
import { siteData } from '../config/siteData';

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectResult: (tabId: string) => void;
}

export const SearchModal: React.FC<SearchModalProps> = ({ isOpen, onClose, onSelectResult }) => {
  const [query, setQuery] = useState('');

  if (!isOpen) return null;

  const searchQuery = query.toLowerCase().trim();

  // Search pages
  const pageResults = searchQuery
    ? [
        { id: 'start', title: 'Start / Hjem', desc: 'Sportsfotograf på Byåsen, Trondheim, portrett, konfirmant' },
        { id: 'om', title: 'Om Svein Sæterbø', desc: 'Innehaver, fotograf, ingeniør og dronepilot' },
        { id: 'produkter', title: 'Produkter og tjenester', desc: 'Sportsfoto, portrett, dronefoto, prosjekt, film, print' },
        { id: 'galleri', title: 'Bildegalleri', desc: 'Portefølje, sport, portrett, drone, astro' },
        { id: 'priser', title: 'Priser & Fornøydgaranti', desc: 'Timepris kr 1 300,- inkl mva, priseksempler' },
        { id: 'kontakt', title: 'Kontakt Svein', desc: 'Send melding via kontaktskjema eller mobil 957 29 641' },
      ].filter(
        (p) => p.title.toLowerCase().includes(searchQuery) || p.desc.toLowerCase().includes(searchQuery)
      )
    : [];

  // Search gallery items
  const galleryResults = searchQuery
    ? siteData.galleri.items.filter(
        (item) =>
          item.title.toLowerCase().includes(searchQuery) ||
          item.category.toLowerCase().includes(searchQuery)
      )
    : [];

  return (
    <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-start justify-center pt-20 px-4 animate-in fade-in duration-200">
      <div className="w-full max-w-2xl bg-neutral-900 border border-neutral-800 rounded-2xl overflow-hidden shadow-2xl">
        
        {/* Search Input Bar */}
        <div className="flex items-center px-4 py-4 border-b border-neutral-800 bg-neutral-950">
          <Search className="w-6 h-6 text-emerald-400 mr-3" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Søk på laviso.no (f.eks. konfirmant, drone, timepris, sport)..."
            className="w-full bg-transparent text-white text-lg placeholder-neutral-500 focus:outline-none"
            autoFocus
          />
          <button
            onClick={onClose}
            className="text-neutral-400 hover:text-white p-1 rounded-lg transition-colors ml-2"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Search Results Area */}
        <div className="max-h-[60vh] overflow-y-auto p-4 space-y-6">
          {!searchQuery && (
            <div className="text-center py-10 text-neutral-500">
              <p className="text-base">Skriv inn et søkeord for å søke på nettstedet.</p>
              <div className="flex flex-wrap gap-2 justify-center mt-4">
                {['Konfirmant', 'Sportsfoto', 'Priser', 'Drone', 'Astro', 'Kontakt'].map((tag) => (
                  <button
                    key={tag}
                    onClick={() => setQuery(tag)}
                    className="px-3 py-1 bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-sm rounded-full transition-colors"
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>
          )}

          {searchQuery && pageResults.length === 0 && galleryResults.length === 0 && (
            <div className="text-center py-12 text-neutral-400">
              Ingen treff funnet for "<span className="text-white">{query}</span>".
            </div>
          )}

          {/* Page Matches */}
          {pageResults.length > 0 && (
            <div>
              <h3 className="text-xs uppercase font-semibold text-emerald-400 tracking-wider mb-2 px-2">
                Sider ({pageResults.length})
              </h3>
              <div className="space-y-1">
                {pageResults.map((page) => (
                  <button
                    key={page.id}
                    onClick={() => {
                      onSelectResult(page.id);
                      onClose();
                    }}
                    className="w-full text-left p-3 rounded-xl hover:bg-neutral-800 transition-colors flex items-center justify-between group"
                  >
                    <div>
                      <div className="text-white font-medium text-base group-hover:text-emerald-400 transition-colors">
                        {page.title}
                      </div>
                      <div className="text-neutral-400 text-xs mt-0.5">{page.desc}</div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-neutral-500 group-hover:text-emerald-400 transition-colors" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Gallery Matches */}
          {galleryResults.length > 0 && (
            <div>
              <h3 className="text-xs uppercase font-semibold text-emerald-400 tracking-wider mb-2 px-2">
                Bilder i galleri ({galleryResults.length})
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {galleryResults.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => {
                      onSelectResult('galleri');
                      onClose();
                    }}
                    className="cursor-pointer group relative rounded-lg overflow-hidden bg-neutral-800 border border-neutral-800 hover:border-emerald-500/50 transition-all"
                  >
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      className="w-full h-28 object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="p-2 bg-neutral-900/90 text-xs text-neutral-300 truncate">
                      {item.title}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

      </div>
    </div>
  );
};
