import React, { useState } from 'react';
import { Search, Menu, X } from 'lucide-react';
import { siteData } from '../config/siteData';

interface HeaderProps {
  activeTab: string;
  setActiveTab: (tabId: string) => void;
  onOpenSearch: () => void;
}

export const Header: React.FC<HeaderProps> = ({ activeTab, setActiveTab, onOpenSearch }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNavClick = (id: string) => {
    setActiveTab(id);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <header className="sticky top-0 z-40 bg-black/95 backdrop-blur-sm border-b border-neutral-900 px-4 md:px-12 py-4">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        
        {/* Logo Left */}
        <button
          onClick={() => handleNavClick('start')}
          className="flex items-center gap-3 text-white text-2xl md:text-3xl font-light tracking-tight group focus:outline-none"
        >
          {/* Custom Camera Icon with motion lines matching logo */}
          <div className="relative flex items-center justify-center text-white">
            <svg
              className="w-10 h-8 md:w-11 md:h-9 text-white group-hover:text-emerald-400 transition-colors"
              viewBox="0 0 100 70"
              fill="none"
              stroke="currentColor"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {/* Motion speed lines on left */}
              <line x1="2" y1="20" x2="20" y2="20" />
              <line x1="6" y1="35" x2="25" y2="35" />
              <line x1="2" y1="50" x2="20" y2="50" />
              
              {/* Camera Body */}
              <rect x="28" y="20" width="66" height="44" rx="8" />
              {/* Camera Lens */}
              <circle cx="61" cy="42" r="14" />
              <circle cx="61" cy="42" r="8" />
              {/* Flash / Top Bump */}
              <path d="M42 20 L48 10 L74 10 L80 20 Z" />
            </svg>
          </div>
          <span className="font-sans text-white text-2xl md:text-3xl font-normal tracking-wide">
            {siteData.meta.siteName}
          </span>
        </button>

        {/* Desktop Navigation */}
        <nav className="hidden md:flex items-center space-x-8">
          {siteData.navigation.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <div key={item.id} className="relative flex flex-col items-center">
                <button
                  onClick={() => handleNavClick(item.id)}
                  className={`text-base font-normal transition-colors py-1 ${
                    isActive ? 'text-white font-medium' : 'text-gray-300 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
                {/* Active Indicator: Bright Green Line under active menu item */}
                {isActive && (
                  <div className="w-8 h-[5px] bg-[#3fb950] rounded-sm mt-1 animate-in fade-in duration-200" />
                )}
              </div>
            );
          })}

          {/* Search Button */}
          <button
            onClick={onOpenSearch}
            aria-label="Søk på siden"
            className="text-white hover:text-emerald-400 transition-colors ml-2 p-1 focus:outline-none"
          >
            <Search className="w-5 h-5" />
          </button>
        </nav>

        {/* Mobile controls */}
        <div className="flex md:hidden items-center gap-3">
          <button
            onClick={onOpenSearch}
            className="text-white p-2 hover:text-emerald-400"
            aria-label="Søk"
          >
            <Search className="w-6 h-6" />
          </button>
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="text-white p-2 focus:outline-none"
            aria-label="Meny"
          >
            {mobileMenuOpen ? <X className="w-7 h-7" /> : <Menu className="w-7 h-7" />}
          </button>
        </div>

      </div>

      {/* Mobile Menu Dropdown */}
      {mobileMenuOpen && (
        <div className="md:hidden mt-4 pb-6 border-t border-neutral-800 pt-4 px-2 space-y-3 bg-black">
          {siteData.navigation.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNavClick(item.id)}
                className={`w-full text-left px-4 py-3 text-lg rounded-lg flex items-center justify-between ${
                  isActive ? 'text-white bg-neutral-900 font-medium' : 'text-neutral-300 hover:bg-neutral-900/50'
                }`}
              >
                <span>{item.label}</span>
                {isActive && <div className="w-3 h-3 rounded-full bg-[#3fb950]" />}
              </button>
            );
          })}
        </div>
      )}
    </header>
  );
};
