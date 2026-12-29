import { useEffect, useState } from 'react';
import { ArrowLeft, Menu, Search, X } from 'lucide-react';
import { meny, sokbart } from '../config/siteData';

const Merke = ({ tekst }: { tekst: string }) => (
  <span className="bg-strek text-white text-[11px] font-bold leading-none px-1.5 py-1 rounded-sm">{tekst}</span>
);

function Sok({ lukk }: { lukk: () => void }) {
  const [ord, setOrd] = useState('');
  const q = ord.trim().toLowerCase();
  const treff = q.length < 2 ? [] : meny.flatMap((m) => {
    const tekst = sokbart[m.id].find((t) => t.toLowerCase().includes(q));
    return tekst || m.navn.toLowerCase().includes(q) ? [{ ...m, tekst: tekst ?? sokbart[m.id][0] ?? '' }] : [];
  });
  return (
    <div className="absolute inset-0 bg-black" onKeyDown={(e) => e.key === 'Escape' && lukk()}>
      <div className="h-14 flex items-center gap-2 px-3 md:px-[70px]">
        <button onClick={lukk} aria-label="Lukk søk" className="size-10 grid place-items-center text-white"><ArrowLeft size={22} /></button>
        <input
          autoFocus
          value={ord}
          onChange={(e) => setOrd(e.target.value)}
          aria-label="Søk på nettstedet"
          placeholder="Søk på nettstedet"
          className="flex-1 min-w-0 h-10 bg-transparent text-white text-lg placeholder:text-[#999] outline-none!"
        />
      </div>
      {q.length >= 2 && (
        <div className="bg-black border-y border-[#333] px-6 md:px-[122px] py-3 max-h-[70svh] overflow-y-auto" aria-live="polite">
          {treff.length === 0 && <p className="py-2">Ingen treff på «{ord.trim()}»</p>}
          {treff.map((t) => (
            <a key={t.id} href={`#${t.id}`} onClick={lukk} className="block py-3 hover:bg-[#151515]">
              <span className="text-white text-lg">{t.navn}</span>
              <span className="block truncate">{t.tekst}</span>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

export function Header({ aktiv }: { aktiv: string }) {
  const [skuff, setSkuff] = useState(false);
  const [sok, setSok] = useState(false);

  useEffect(() => {
    if (!skuff) return;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setSkuff(false);
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [skuff]);

  return (
    <header className="sticky top-0 z-40 bg-black h-14">
      <div className="h-full flex items-center pl-1 pr-1 lg:pl-[72px] lg:pr-[54px]">
        <button className="lg:hidden size-10 grid place-items-center text-white" onClick={() => setSkuff(true)} aria-label="Åpne meny" aria-expanded={skuff}>
          <Menu size={24} />
        </button>
        <a href="#start" className="shrink-0">
          <img src="./bilder/logo.png" alt="laviso.no" width="224" height="48" className="block" />
        </a>
        <nav className="hidden lg:flex ml-auto h-full gap-[22px]" aria-label="Hovedmeny">
          {meny.map((m) => (
            <a
              key={m.id}
              href={`#${m.id}`}
              aria-current={aktiv === m.id ? 'page' : undefined}
              className={`h-full px-0.5 flex items-center gap-2 border-y-8 border-t-transparent text-white whitespace-nowrap ${aktiv === m.id ? 'border-b-strek' : 'border-b-transparent hover:border-b-[#333]'}`}
            >
              {m.navn}
              {m.merke && <Merke tekst={m.merke} />}
            </a>
          ))}
        </nav>
        <button className="ml-auto lg:ml-[14px] size-10 grid place-items-center text-white" onClick={() => setSok(true)} aria-label="Åpne søk">
          <Search size={20} strokeWidth={2.5} />
        </button>
      </div>

      {sok && <Sok lukk={() => setSok(false)} />}

      {skuff && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/60" onClick={() => setSkuff(false)}>
          <nav className="h-full w-72 max-w-[85vw] bg-[#111] pt-2 overflow-y-auto" aria-label="Hovedmeny" onClick={(e) => e.stopPropagation()}>
            <button className="size-12 grid place-items-center text-white" onClick={() => setSkuff(false)} aria-label="Lukk meny"><X /></button>
            {meny.map((m) => (
              <a
                key={m.id}
                href={`#${m.id}`}
                onClick={() => setSkuff(false)}
                aria-current={aktiv === m.id ? 'page' : undefined}
                className={`flex items-center gap-3 h-12 px-5 text-white border-l-8 ${aktiv === m.id ? 'border-strek' : 'border-transparent'}`}
              >
                {m.navn}
                {m.merke && <Merke tekst={m.merke} />}
              </a>
            ))}
          </nav>
        </div>
      )}
    </header>
  );
}
