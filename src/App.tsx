import React, { useState, useEffect } from 'react';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { SearchModal } from './components/SearchModal';
import { GalleryLightbox } from './components/GalleryLightbox';
import { StartPage } from './components/pages/StartPage';
import { OmPage } from './components/pages/OmPage';
import { ProdukterPage } from './components/pages/ProdukterPage';
import { GalleriPage } from './components/pages/GalleriPage';
import { PriserPage } from './components/pages/PriserPage';
import { KontaktPage } from './components/pages/KontaktPage';
import { GalleryItem } from './config/siteData';

export default function App() {
  const [activeTab, setActiveTab] = useState<string>('start');
  const [isSearchOpen, setIsSearchOpen] = useState<boolean>(false);
  const [selectedLightboxItem, setSelectedLightboxItem] = useState<GalleryItem | null>(null);
  const [lightboxItemsList, setLightboxItemsList] = useState<GalleryItem[]>([]);

  // Sync hash routing for GitHub Pages static compatibility
  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.replace('#', '');
      if (['start', 'om', 'produkter', 'galleri', 'priser', 'kontakt'].includes(hash)) {
        setActiveTab(hash);
      }
    };

    handleHashChange();
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const handleTabChange = (tabId: string) => {
    setActiveTab(tabId);
    window.location.hash = tabId;
  };

  const handleOpenLightbox = (item: GalleryItem, filteredList: GalleryItem[]) => {
    setSelectedLightboxItem(item);
    setLightboxItemsList(filteredList);
  };

  return (
    <div className="min-h-screen bg-black text-white font-sans flex flex-col justify-between selection:bg-emerald-500 selection:text-black">
      
      <div>
        {/* Universal Header */}
        <Header
          activeTab={activeTab}
          setActiveTab={handleTabChange}
          onOpenSearch={() => setIsSearchOpen(true)}
        />

        {/* Main Content Pages */}
        <main className="min-h-[70vh]">
          {activeTab === 'start' && (
            <StartPage onNavigateToContact={() => handleTabChange('kontakt')} />
          )}
          {activeTab === 'om' && <OmPage />}
          {activeTab === 'produkter' && <ProdukterPage />}
          {activeTab === 'galleri' && (
            <GalleriPage onOpenLightbox={handleOpenLightbox} />
          )}
          {activeTab === 'priser' && <PriserPage />}
          {activeTab === 'kontakt' && <KontaktPage />}
        </main>
      </div>

      {/* Universal Footer */}
      <Footer />

      {/* Modals */}
      <SearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onSelectResult={(tabId) => handleTabChange(tabId)}
      />

      <GalleryLightbox
        item={selectedLightboxItem}
        items={lightboxItemsList}
        onClose={() => setSelectedLightboxItem(null)}
        onNavigate={(newItem) => setSelectedLightboxItem(newItem)}
      />

    </div>
  );
}
