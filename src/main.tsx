import { useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/archivo/wdth.css';
import './index.css';
import { App } from './App';

// Gamle adresser (laviso.no/priser, #produkter osv.) sendes til riktig del av siden
const gamle: Record<string, string> = { start: 'topp', produkter: 'tjenester', galleri: 'bilder', nyheter: 'aktuelt' };
const deler = ['topp', 'bilder', 'tjenester', 'priser', '3d-print', 'aktuelt', 'om', 'kontakt'];
const siste = location.pathname.split('/').pop() ?? '';
let del = location.hash.slice(1);
if (siste && siste !== 'index.html') {
  del = del || siste;
  history.replaceState(null, '', location.pathname.slice(0, -siste.length));
}
del = gamle[del] ?? del;

function Rot() {
  useEffect(() => {
    if (!deler.includes(del) || del === 'topp') return;
    history.replaceState(null, '', '#' + del);
    document.getElementById(del)?.scrollIntoView({ behavior: 'instant' });
  }, []);
  return <App />;
}

createRoot(document.getElementById('root')!).render(<Rot />);
