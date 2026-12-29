import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { meny } from '../config/siteData';
import { Logo } from './Logo';

const Merke = ({ tekst }: { tekst: string }) => (
  <span className="bg-gronn text-black text-xs font-bold leading-none px-1.5 py-1 rounded-sm">{tekst}</span>
);

export function Header({ aktiv }: { aktiv: string }) {
  const [aapen, setAapen] = useState(false);
  return (
    <header className="sticky top-0 z-40 bg-black border-b border-linje">
      <div className="mx-auto max-w-7xl px-5 md:px-10 h-18 flex items-center justify-between gap-6">
        <a href="#start" aria-label="laviso.no, til forsiden" onClick={() => setAapen(false)}>
          <Logo className="h-9 md:h-10 w-auto" />
        </a>
        <nav className="hidden lg:flex h-full items-stretch gap-7" aria-label="Hovedmeny">
          {meny.map((m) => (
            <a
              key={m.id}
              href={`#${m.id}`}
              aria-current={aktiv === m.id ? 'page' : undefined}
              className={`flex items-center gap-2 border-b-4 pt-1 whitespace-nowrap transition-colors ${
                aktiv === m.id ? 'border-gronn text-white' : 'border-transparent text-tekst hover:text-white'
              }`}
            >
              {m.navn}
              {m.merke && <Merke tekst={m.merke} />}
            </a>
          ))}
        </nav>
        <button
          className="lg:hidden size-11 -mr-2 grid place-items-center"
          onClick={() => setAapen(!aapen)}
          aria-expanded={aapen}
          aria-label={aapen ? 'Lukk meny' : 'Åpne meny'}
        >
          {aapen ? <X /> : <Menu />}
        </button>
      </div>
      {aapen && (
        <nav className="lg:hidden border-t border-linje px-5 pb-4" aria-label="Hovedmeny">
          {meny.map((m) => (
            <a
              key={m.id}
              href={`#${m.id}`}
              onClick={() => setAapen(false)}
              aria-current={aktiv === m.id ? 'page' : undefined}
              className={`flex items-center gap-3 py-3.5 text-lg border-b border-linje last:border-0 ${
                aktiv === m.id ? 'text-gronn' : 'text-white'
              }`}
            >
              {m.navn}
              {m.merke && <Merke tekst={m.merke} />}
            </a>
          ))}
        </nav>
      )}
    </header>
  );
}
