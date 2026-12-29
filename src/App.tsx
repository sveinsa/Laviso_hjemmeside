import { useEffect, useState } from 'react';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { meny } from './config/siteData';
import { StartPage } from './components/pages/StartPage';
import { OmPage } from './components/pages/OmPage';
import { ProdukterPage } from './components/pages/ProdukterPage';
import { GalleriPage } from './components/pages/GalleriPage';
import { Print3dPage } from './components/pages/Print3dPage';
import { AktueltPage } from './components/pages/AktueltPage';
import { PriserPage } from './components/pages/PriserPage';
import { KontaktPage } from './components/pages/KontaktPage';

const sider: Record<string, () => React.ReactNode> = {
  start: StartPage,
  om: OmPage,
  produkter: ProdukterPage,
  galleri: GalleriPage,
  '3d-print': Print3dPage,
  aktuelt: AktueltPage,
  priser: PriserPage,
  kontakt: KontaktPage,
};

function finnSide() {
  // Gamle adresser fra Google Sites (laviso.no/priser) sendes til #priser
  const siste = location.pathname.split('/').pop() ?? '';
  if (siste && siste !== 'index.html') {
    const mappe = location.pathname.slice(0, -siste.length);
    history.replaceState(null, '', mappe + '#' + (siste in sider ? siste : 'start'));
  }
  const id = location.hash.slice(1).replace('nyheter', 'aktuelt');
  return id in sider ? id : 'start';
}

export default function App() {
  const [side, setSide] = useState(finnSide);

  useEffect(() => {
    const bytt = () => {
      setSide(finnSide());
      window.scrollTo({ top: 0, behavior: 'instant' });
    };
    window.addEventListener('hashchange', bytt);
    return () => window.removeEventListener('hashchange', bytt);
  }, []);

  useEffect(() => {
    const navn = meny.find((m) => m.id === side)?.navn;
    document.title = side === 'start' ? 'Sportsfotograf på Byåsen i Trondheim | laviso.no' : `${navn} | laviso.no`;
  }, [side]);

  const Side = sider[side];
  return (
    <div className="min-h-screen flex flex-col">
      <Header aktiv={side} />
      <div className="flex-1">
        <Side />
      </div>
      <Footer />
    </div>
  );
}
