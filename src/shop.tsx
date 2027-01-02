import { Snart } from './Snart';
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { Rotate3d, Lock, ArrowLeft, ChevronDown, CreditCard, MapPin, Minus, Package, Plus, Search, ShoppingBag, SlidersHorizontal, Undo2, X } from 'lucide-react';
import '@fontsource-variable/hanken-grotesk';
import './index.css';
import vilkarFil from '../content/vilkar.json';
import { Bildevisning } from './Bildevisning';
import { bilde, butikk, kontakt, print3d, printliste, rot } from './innhold';
import { Vinkelvalg } from './skilt/Vinkelvalg';
import { lesStatus, STATUSIDEER, type Statusskilt, type Vinkel } from '../delt/status';
import { PrintStille } from './Printer';
import { type Valg, lagerId, apningsdag, betalingsvalg, BRUKT, egen, fraPris, kanKjopes, KATEGORIER, kapitler, kr, lagVare, maksAntall, portoFor, rabattFor, regnUt, stykkpris, selgerLinjer, venter, type Bestilt, type Betaling, type Levering, type Vare } from '../delt/butikk';

const vilkar = vilkarFil as Record<string, any>;
const filer = import.meta.glob('../content/produkter/*.md', { eager: true, import: 'default' }) as Record<string, any>;
const varer: (Vare & { html: string })[] = Object.entries(filer)
  .map(([sti, r]) => ({ ...lagVare(sti.split('/').pop()!.slice(0, -3), r), html: String(r.html ?? '') }))
  .filter((v) => !v.skjult)
  .sort((a, b) => a.rekkefolge - b.rekkefolge || a.tittel.localeCompare(b.tittel, 'nb'));

// Bare kategorier som har varer, vises
const plass = (k: string) => (KATEGORIER.includes(k) ? KATEGORIER.indexOf(k) : 99);
const kategorier = [...new Set(varer.flatMap((v) => v.kategorier))].sort((a, b) => plass(a) - plass(b) || a.localeCompare(b, 'nb'));

// Skiltbyggeren lastes først når noen åpner den
const Skiltbygger = lazy(() => import('./skilt/Skiltbygger'));
const Skiltbilde = lazy(() => import('./skilt/Skiltbygger').then((m) => ({ default: m.Skiltbilde })));

const Farebygger = lazy(() => import('./skilt/Farebygger'));
const Modell3D = lazy(() => import('./Modell3D'));
const Veibygger = lazy(() => import('./skilt/Veibygger'));
const Bilbygger = lazy(() => import('./skilt/Veibygger').then((m) => ({ default: m.Bilbygger })));
const Veibilde = lazy(() => import('./skilt/Veibygger').then((m) => ({ default: m.Veibilde })));
const Statusfigur = lazy(() => import('./skilt/Statusbygger'));
const Statusvalg = lazy(() => import('./skilt/Statusbygger').then((m) => ({ default: m.Statusvalg })));
const Statusmini = lazy(() => import('./skilt/Statusbygger').then((m) => ({ default: m.Statusmini })));
const Statusbilde = lazy(() => import('./skilt/Statusbygger').then((m) => ({ default: m.Statusbilde })));
const Farebilde = lazy(() => import('./skilt/Farebygger').then((m) => ({ default: m.Farebilde })));

const Kartvelger = lazy(() => import('./kart/Kartvelger'));
const Kartbilde = lazy(() => import('./kart/Kartvelger').then((m) => ({ default: m.Kartbilde })));

const Modellbygger = lazy(() => import('./modell/Modellbygger'));
const Modellbilde = lazy(() => import('./modell/Modellbygger').then((m) => ({ default: m.Modellbilde })));

const lager = {
  les: (): { kurv: Bestilt[]; levering: Levering } => {
    try {
      const d = JSON.parse(localStorage.getItem('laviso-kurv') ?? '');
      return { kurv: (Array.isArray(d.kurv) ? d.kurv : []).filter((b: Bestilt) => varer.some((v) => v.id === b?.id)), levering: d.levering === 'henting' ? 'henting' : 'post' };
    } catch { return { kurv: [], levering: 'post' }; }
  },
  skriv: (d: unknown) => { try { localStorage.setItem('laviso-kurv', JSON.stringify(d)); } catch { /* kurven varer da bare til siden lukkes */ } },
};

async function api(sti: string, kropp?: unknown) {
  const s = await fetch(`${rot}api/${sti}`, kropp ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(kropp) } : undefined);
  const d = await s.json().catch(() => null);
  if (!s.ok || !d) throw new Error(d?.feil ?? 'Vi fikk ikke kontakt med nettbutikken. Prøv igjen.');
  return d;
}

const shop = `${rot}shop/`;
const vilkarside = `${shop}vilkar/`;
const paaVilkar = /\/vilkar\/?$/.test(location.pathname);

type Status = { apen: boolean; test: boolean; vipps?: boolean; solgt?: string[]; lager?: Record<string, number> };
/** Lagerstatus for det antallet kunden vil ha. Tomt lager stopper ikke bestillingen. */
const lagertekst = (paa: number, antall = 1) => (paa <= 0 ? 'Ikke på lager akkurat nå, men du kan bestille.' : antall > paa ? `${paa} på lager. Resten lages på bestilling.` : `${paa} på lager`);
const felt = 'w-full rounded-md border border-[#777b73] bg-[#262924] px-4 py-3 text-white';
const strek = 'border-t border-[#3a3d38]';
const Tekst = ({ html }: { html: string }) => <div className="brodtekst" dangerouslySetInnerHTML={{ __html: html }} />;
const Tilbake = ({ til = '#', children = 'Alle varer' }: { til?: string; children?: ReactNode }) => (
  <a href={til} className="inline-flex items-center gap-2 text-white hover:underline underline-offset-4"><ArrowLeft size={18} /> {children}</a>
);

const Merke = ({ children, lys = false }: { children: ReactNode; lys?: boolean }) => <span className={`rounded px-2 py-0.5 text-[13px] sm:text-sm font-medium ${lys ? 'bg-white text-black' : 'bg-black/80 text-white'}`}>{children}</span>;

/** Varer som også finnes i andre utgaver, for eksempel med egen tekst. Kunden bytter mellom dem på varesiden. */
const utgaverAv = (v: Vare) => { const id = v.utgaveAv || v.id, l = varer.filter((x) => x.id === id || x.utgaveAv === id); return l.length > 1 ? l.sort((a, b) => Number(!!a.utgaveAv) - Number(!!b.utgaveAv)) : []; };
const harUtgaver = (v: Vare) => !v.utgaveAv && utgaverAv(v).length > 0;
function Utgaver({ v }: { v: Vare }) {
  const l = utgaverAv(v); if (!l.length) return null;
  return (
    <nav aria-label="Velg utgave" className="mt-6">
      <p className="font-semibold text-white">Velg utgave</p>
      <ul className="mt-2 flex flex-wrap gap-2">{l.map((x) => <li key={x.id}><a href={`#vare/${x.id}`} aria-current={x.id === v.id ? 'true' : undefined} className={`block rounded-md border px-4 py-2 ${x.id === v.id ? 'border-white bg-white text-black' : 'border-[#777b73] text-white hover:border-white'}`}>{x.utgaveNavn || x.tittel}<span className="block text-[15px] leading-snug">{kr(fraPris(x))}</span></a></li>)}</ul>
    </nav>
  );
}

/** bred: bildet til venstre og teksten til høyre, når varen er alene på en rad på mobil */
function Varekort({ v, bred = false }: { v: Vare; bred?: boolean }) {
  const pris = fraPris(v);
  return (
    <li className={`min-w-0 ${bred ? 'col-span-2' : ''}`}>
      <a href={`#vare/${v.id}`} className={`group flex h-full ${bred ? '' : 'flex-col'} overflow-hidden rounded-lg border border-[#3a3d38] bg-[#22251f] transition-colors hover:border-[#8a8e85]`}>
        <div className={`relative aspect-[4/3] bg-[#282b26] ${bred ? 'w-[calc(50%-6px)] shrink-0 [&>img]:absolute [&>img]:inset-0' : ''}`}>
          {v.bilder[0] && <img src={bilde(v.bilder[0])} alt="" loading="lazy" className="size-full object-cover" />}
          {kanKjopes(v) && <Snart apner={v.apner} />}
          <div className="absolute left-2 top-2 flex flex-wrap gap-1.5">
            {v.utsolgt ? <Merke lys>{v.brukt ? 'Solgt' : 'Utsolgt'}</Merke> : v.eksempel && <Merke lys>Eksempel</Merke>}
            {v.brukt && !v.utsolgt && <Merke>Brukt</Merke>}
            {egen(v) ? <Merke>Lag din egen</Merke> : harUtgaver(v) && <Merke>Egen tekst mulig</Merke>}
            {v.rabatt.length > 0 && <Merke>Mengderabatt</Merke>}
          </div>
        </div>
        <div className="flex grow flex-col p-3 sm:p-4">
          <h2 className="text-base sm:text-lg font-semibold leading-snug tracking-normal text-white group-hover:underline underline-offset-4">{v.tittel}</h2>
          <p className="mt-1 hidden sm:block text-[15px] leading-snug">{v.kort}</p>
          <p className="mt-auto pt-3 text-lg sm:text-xl font-semibold text-white">{pris ? <>{(new Set(v.valg.map((x) => x.ore)).size > 1 || v.modell) && <span className="text-[15px] font-normal">fra </span>}{kr(pris)}</> : <span className="text-base sm:text-lg">Pris etter avtale</span>}</p>
          <Tilgang v={v} />
        </div>
      </a>
    </li>
  );
}
/** Om varen ligger klar eller lages når noen bestiller */
function Tilgang({ v }: { v: Vare }) {
  if (!kanKjopes(v)) return null;
  if (venter(v.apner)) return <p className="mt-0.5 text-[14px] sm:text-[15px]">Kan bestilles fra {apningsdag(v.apner)}</p>;
  const klar = v.lager !== null ? v.lager > 0 : v.brukt;
  return <p className="mt-0.5 flex items-center gap-2 text-[14px] sm:text-[15px]"><span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${klar ? 'bg-gronn' : 'border border-[#9a9e95]'}`} />{klar ? `${v.lager ?? 1} på lager` : 'Lages på bestilling'}</p>;
}

const Rutenett = ({ varer, fire = false }: { varer: Vare[]; fire?: boolean }) => (
  <ul className={`grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 ${fire ? 'lg:grid-cols-4' : ''}`}>{varer.map((v) => <Varekort key={v.id} v={v} />)}</ul>
);

/** På mobil deles varene inn etter kategori, så det går raskt å finne fram. Kategoriene kommer i samme rekkefølge som varene. */
function Grupper({ varer }: { varer: Vare[] }) {
  const navn = [...new Set(varer.map((v) => v.kategorier[0] ?? 'Andre varer'))];
  return navn.map((k, n) => {
    const i = varer.filter((v) => (v.kategorier[0] ?? 'Andre varer') === k);
    return (
      <section key={k} aria-label={k} className={n ? 'mt-10' : ''}>
        <h2 className="mb-3 text-[22px] leading-tight tracking-normal text-white">{k}</h2>
        <ul className="grid grid-cols-2 gap-3">{i.map((v, j) => <Varekort key={v.id} v={v} bred={i.length % 2 === 1 && j === i.length - 1} />)}</ul>
      </section>
    );
  });
}
const mobil = matchMedia('(max-width: 767px)');
const useMobil = () => useSyncExternalStore((f) => { mobil.addEventListener('change', f); return () => mobil.removeEventListener('change', f); }, () => mobil.matches);

const SORTERING = { anbefalt: 'Anbefalt', lav: 'Pris, lav til høy', hoy: 'Pris, høy til lav', navn: 'Navn, A til Å' };
type Sortering = keyof typeof SORTERING;
const PRISER: [string, number, number][] = [['Under 200 kr', 0, 200], ['200 til 499 kr', 200, 500], ['500 til 999 kr', 500, 1000], ['1000 kr og over', 1000, Infinity]];
const FILTRE: [string, (v: Vare) => boolean][] = [
  ['Kan bestilles nå', (v) => kanKjopes(v) && !venter(v.apner)],
  ['På lager', (v) => kanKjopes(v) && (v.lager !== null ? v.lager > 0 : v.brukt)],
  ['Lag din egen', (v) => egen(v) || harUtgaver(v)],
  ...PRISER.map(([navn, fra, til]): [string, (v: Vare) => boolean] => [navn, (v) => fraPris(v) > 0 && fraPris(v) >= fra * 100 && fraPris(v) < til * 100]),
];
interface Utvalg { sok: string; sorter: Sortering; filtre: string[] }
/** Alle ordene må finnes i tittel, kategori eller beskrivelse. Treff i tittelen kommer først. */
const sokeord = (s: string) => s.toLowerCase().split(/\s+/).filter(Boolean);
const soketekst = new Map(varer.map((v) => [v.id, `${harUtgaver(v) ? 'egen tekst ' : ''}${v.tittel} ${v.kort} ${v.kategorier.join(' ')} ${v.html.replace(/<[^>]+>/g, ' ')}`.toLowerCase()]));
const treff = (v: Vare, sok: string) => sokeord(sok).every((o) => soketekst.get(v.id)!.includes(o));
const iTittel = (v: Vare, sok: string) => sokeord(sok).every((o) => v.tittel.toLowerCase().includes(o));
/** Filtre på pris utvider hverandre. De andre snevrer inn. */
function filtrer(liste: Vare[], valgt: string[]) {
  const pris = PRISER.filter(([n]) => valgt.includes(n)).map(([n]) => n), test = (n: string) => FILTRE.find(([x]) => x === n)![1];
  return liste.filter((v) => valgt.every((n) => pris.includes(n) || test(n)(v)) && (!pris.length || pris.some((n) => test(n)(v))));
}
/** Det som kan bestilles nå, kommer først. Så det som åpner senere, og brukt utstyr til slutt. */
const tur = (v: Vare) => (v.brukt ? 2 : venter(v.apner) ? 1 : 0);
function sortert(liste: Vare[], { sorter, sok }: Utvalg) {
  const p = (v: Vare, tom: number) => fraPris(v) || tom; // varer uten pris kommer sist
  if (sorter === 'lav') return [...liste].sort((a, b) => p(a, Infinity) - p(b, Infinity));
  if (sorter === 'hoy') return [...liste].sort((a, b) => p(b, -1) - p(a, -1));
  if (sorter === 'navn') return [...liste].sort((a, b) => a.tittel.localeCompare(b.tittel, 'nb'));
  return sok ? [...liste].sort((a, b) => Number(iTittel(b, sok)) - Number(iTittel(a, sok))) : [...liste].sort((a, b) => tur(a) - tur(b));
}

function Sokefelt({ verdi, sett, id }: { verdi: string; sett: (s: string) => void; id: string }) {
  return (
    <form role="search" className="relative w-full" onSubmit={(e) => { e.preventDefault(); if (paaVilkar) location.href = `${shop}#sok/${encodeURIComponent(verdi)}`; else (document.activeElement as HTMLElement)?.blur(); }}>
      <label htmlFor={id} className="sr-only">Søk i nettbutikken</label>
      <Search size={19} aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#b4b8b0]" />
      <input id={id} type="search" value={verdi} onChange={(e) => sett(e.target.value)} placeholder="Søk etter varer" autoComplete="off" enterKeyHint="search" className="h-11 w-full rounded-md border border-[#777b73] bg-[#262924] pl-11 pr-4 text-white placeholder:text-[#b4b8b0]" />
    </form>
  );
}

const Fordeler = ({ className, vipps }: { className: string; vipps?: boolean }) => (
  <ul className={`${className} grid grid-cols-2 lg:grid-cols-4 rounded-lg border border-[#3a3d38] bg-[#1b1d1a] text-[14px] sm:text-[15px] leading-snug [&>li]:flex [&>li]:gap-3 [&>li]:p-3.5 sm:[&>li]:p-4 [&_svg]:shrink-0 [&_svg]:text-gronn [&_strong]:block [&_strong]:font-semibold [&_strong]:text-white`}>
    <li><Package size={22} aria-hidden="true" /><span><strong>Frakt fra {kr(Number(butikk.frakt_liten) * 100)}</strong>Sendes etter ca. 7 dager</span></li>
    <li><MapPin size={22} aria-hidden="true" /><span><strong>Hent gratis</strong>På Byåsen i Trondheim</span></li>
    <li><CreditCard size={22} aria-hidden="true" /><span><strong>Betal og sjekk ut med Vipps</strong>{vipps ? 'Eller faktura på SMS' : 'Kommer om få dager. Nå: faktura på SMS'}</span></li>
    <li><Undo2 size={22} aria-hidden="true" /><span><strong>14 dagers angrerett</strong>Unntatt varer laget til deg</span></li>
  </ul>
);

function Vareliste({ liste, kategori, valg, sett }: { liste: Vare[]; kategori?: string; valg: Utvalg; sett: (u: Partial<Utvalg>) => void }) {
  const [apent, setApent] = useState(false), smal = useMobil();
  const { sok, sorter, filtre } = valg;
  const funnet = liste.filter((v) => !v.utgaveAv && treff(v, sok)), iKategori = funnet.filter((v) => !kategori || v.kategorier.includes(kategori));
  const vises = sortert(filtrer(iKategori, filtre), valg);
  const bytt = (n: string) => sett({ filtre: filtre.includes(n) ? filtre.filter((x) => x !== n) : [...filtre, n] });
  // Antallet bak et filter er det kunden får ved å krysse av, med de andre filtrene på
  const antall = (n: string) => { const erPris = PRISER.some(([x]) => x === n); return filtrer(iKategori, [...filtre.filter((x) => x !== n && !(erPris && PRISER.some(([y]) => y === x))), n]).length; };
  const gruppe = (tittel: string, navn: string[]) => (
    <fieldset key={tittel} className="mt-7">
      <legend className="font-semibold text-white">{tittel}</legend>
      {navn.map((n) => {
        const x = antall(n), pa = filtre.includes(n);
        return <label key={n} className={`flex min-h-10 items-center gap-3 ${x || pa ? 'cursor-pointer' : 'opacity-45'}`}><input type="checkbox" checked={pa} disabled={!x && !pa} onChange={() => bytt(n)} className="size-5 shrink-0 accent-gronn" /><span className={pa ? 'text-white' : ''}>{n}</span><span className="ml-auto text-[15px] tabular-nums">{x}</span></label>;
      })}
    </fieldset>
  );
  const filtervalg = [gruppe('Tilgjengelighet', FILTRE.slice(0, 3).map(([n]) => n)), gruppe('Pris', PRISER.map(([n]) => n))];
  const kategorirader = [undefined, ...kategorier].map((k) => ({ k, n: funnet.filter((v) => !k || v.kategorier.includes(k)).length }));
  return (
    <div className="mt-8 grid grid-cols-1 lg:grid-cols-[230px_1fr] gap-x-10">
      <aside aria-label="Kategorier og filtre" className="min-w-0 lg:self-start lg:[@media(min-height:800px)]:sticky lg:top-24">
        <label className="relative block md:hidden"><span className="mb-1.5 block font-semibold text-white">Kategori</span>
          <select value={kategori ?? ''} onChange={(e) => { location.hash = e.target.value ? `#kategori/${encodeURIComponent(e.target.value)}` : ''; }} className="h-12 w-full appearance-none rounded-md border border-[#777b73] bg-[#262924] pl-4 pr-10 text-white cursor-pointer">{kategorirader.map(({ k, n }) => <option key={k ?? ''} value={k ?? ''}>{k ?? 'Alle varer'} ({n})</option>)}</select>
          <ChevronDown size={18} aria-hidden="true" className="pointer-events-none absolute bottom-[15px] right-3 text-white" />
        </label>
        <nav aria-label="Kategorier" className="max-md:hidden">
          <h2 className="hidden lg:block text-base font-semibold leading-normal tracking-normal text-white">Kategorier</h2>
          <ul className="flex flex-wrap gap-2 lg:mt-1 lg:block">
            {kategorirader.map(({ k, n }) => {
              const her = k === kategori;
              return <li key={k ?? 'alle'} className="shrink-0"><a href={k ? `#kategori/${encodeURIComponent(k)}` : '#'} aria-current={her ? 'true' : undefined} className={`flex items-center gap-3 max-lg:rounded-full max-lg:border max-lg:px-4 max-lg:py-2 lg:min-h-10 lg:border-l-2 lg:pl-3 ${her ? 'max-lg:border-white max-lg:bg-white max-lg:text-black lg:border-gronn lg:font-semibold lg:text-white' : 'text-white max-lg:border-[#777b73] lg:border-[#3a3d38] lg:text-tekst lg:hover:border-white lg:hover:text-white'}`}>{k ?? 'Alle varer'}<span className="ml-auto text-[15px] font-normal tabular-nums max-lg:opacity-70">{n}</span></a></li>;
            })}
          </ul>
        </nav>
        <div className="hidden lg:block">{filtervalg}</div>
      </aside>
      <section aria-label="Varer" className="min-w-0 max-lg:mt-4">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3 border-b border-[#3a3d38] pb-4">
          <button type="button" aria-expanded={apent} aria-controls="filtre" onClick={() => setApent(!apent)} className="lg:hidden inline-flex min-h-11 items-center gap-2 rounded-md border border-[#777b73] px-4 text-white cursor-pointer"><SlidersHorizontal size={18} aria-hidden="true" /> Filter{filtre.length > 0 && ` (${filtre.length})`}</button>
          <p role="status" className="max-lg:order-last max-lg:w-full text-white">{vises.length} {vises.length === 1 ? 'vare' : 'varer'}{sok.trim() && <> for «{sok.trim()}»</>}</p>
          <label className="relative ml-auto inline-flex items-center gap-3"><span className="max-sm:sr-only">Sorter etter</span>
            <select value={sorter} onChange={(e) => sett({ sorter: e.target.value as Sortering })} className="h-11 appearance-none rounded-md border border-[#777b73] bg-[#262924] pl-4 pr-10 text-white cursor-pointer">{Object.entries(SORTERING).map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select>
            <ChevronDown size={18} aria-hidden="true" className="pointer-events-none absolute right-3 text-white" />
          </label>
        </div>
        <div id="filtre" hidden={!apent} className={`lg:hidden ${apent ? 'sm:grid grid-cols-2 gap-x-10 border-b border-[#3a3d38] pb-5' : ''}`}>{filtervalg}</div>
        {(filtre.length > 0 || sok.trim()) && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {sok.trim() && <button type="button" onClick={() => sett({ sok: '' })} aria-label={`Fjern søket ${sok.trim()}`} className="inline-flex min-h-10 items-center gap-2 rounded-md bg-[#33372f] px-3 text-[15px] text-white cursor-pointer hover:bg-[#444940]">Søk: {sok.trim()} <X size={16} /></button>}
            {filtre.map((n) => <button key={n} type="button" onClick={() => bytt(n)} aria-label={`Fjern filteret ${n}`} className="inline-flex min-h-10 items-center gap-2 rounded-md bg-[#33372f] px-3 text-[15px] text-white cursor-pointer hover:bg-[#444940]">{n} <X size={16} /></button>)}
            <button type="button" onClick={() => sett({ filtre: [], sok: '' })} className="min-h-10 px-2 text-[15px] text-white underline underline-offset-4 cursor-pointer">Fjern alle</button>
          </div>
        )}
        {kategori === BRUKT && <p className="mt-4">Brukte varer selges uten garanti. Reklamasjonsretten din etter loven gjelder.</p>}
        <div className="mt-5">
          {vises.length ? smal && !kategori && !sok.trim() && !filtre.length && sorter === 'anbefalt' ? <Grupper varer={vises} /> : <Rutenett varer={vises} /> : (
            <div className="rounded-lg border border-[#3a3d38] px-6 py-12 text-center">
              <h2 className="text-xl text-white tracking-normal">Ingen varer passer</h2>
              <p className="mt-2">Prøv et annet ord, eller fjern et filter.</p>
              <div className="mt-5 flex flex-wrap justify-center gap-3"><button type="button" onClick={() => { sett({ filtre: [], sok: '' }); location.hash = ''; }} className="knapp fylt">Vis alle varer</button><a href={`${rot}#kontakt`} className="knapp ramme">Spør etter en vare</a></div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function Antall({ verdi, sett, navn, maks }: { verdi: number; sett: (n: number) => void; navn: string; maks: number }) {
  if (maks === 1) return null;
  const k = 'size-11 grid place-items-center text-white disabled:opacity-35 cursor-pointer disabled:cursor-default';
  return (
    <div className="inline-flex items-center rounded-full border border-[#777b73]" role="group" aria-label={`Antall ${navn}`}>
      <button type="button" className={k} disabled={verdi <= 1} onClick={() => sett(verdi - 1)} aria-label="Færre"><Minus size={17} /></button>
      <span className="w-6 text-center text-white tabular-nums" aria-live="polite">{verdi}</span>
      <button type="button" className={k} disabled={verdi >= maks} onClick={() => sett(verdi + 1)} aria-label="Flere"><Plus size={17} /></button>
    </div>
  );
}

/** Diameterne i navnet på en utgave: «31,8 mm» eller «Universal, 22 til 35 mm» */
const maalIn = (navn: string) => (navn.match(/\d+(,\d+)?/g) ?? []).map((x) => Number(x.replace(',', '.')));
/** Regner omkrets om til diameter, og velger størrelsen som passer */
function Omkrets({ v, sett }: { v: Vare; sett: (navn: string) => void }) {
  const [t, setT] = useState('');
  const finn = (x: string) => {
    const n = Number(x.replace(/\s|mm|cm/gi, '').replace(',', '.'));
    if (!x.trim() || !(n > 0)) return null;
    const mm = n < 25 ? n * 10 : n, d = mm / Math.PI; // små tall er oppgitt i cm
    const maal = v.valg.map((y) => ({ navn: y.navn, d: maalIn(y.navn) })), naer = maal.filter((y) => y.d.length === 1).sort((a, b) => Math.abs(a.d[0] - d) - Math.abs(b.d[0] - d))[0], alle = maal.find((y) => y.d.length === 2 && d >= y.d[0] - 0.3 && d <= y.d[1] + 0.3); // universalfestet tar det som er imellom
    return { d, mm, passer: naer && Math.abs(naer.d[0] - d) <= 1 ? naer.navn : alle?.navn ?? '' };
  };
  const r = finn(t), tall = (x: number) => x.toLocaleString('nb-NO', { maximumFractionDigits: 1 });
  return (
    <div className="mt-4 rounded-md bg-[#282b26] px-4 py-3.5">
      <label className="block text-white"><span className="font-semibold">Usikker på størrelsen?</span> Mål rundt styret med en tråd eller papirstrimmel, og skriv inn omkretsen.
        <span className="mt-2.5 flex items-center gap-2.5"><input type="text" inputMode="decimal" value={t} onChange={(e) => { setT(e.target.value); const p = finn(e.target.value)?.passer; if (p) sett(p); }} className={`${felt} !w-28`} />mm</span>
      </label>
      <p className="mt-2.5" aria-live="polite">{r && <>{r.mm !== Number(t.replace(',', '.')) && `${tall(r.mm)} mm rundt. `}Diameter: <strong className="text-white">{tall(r.d)} mm</strong>. {r.passer ? `Størrelsen ${r.passer} passer, og er valgt.` : 'Ingen av størrelsene passer. Mål en gang til, eller ta kontakt.'}</>}</p>
    </div>
  );
}

/** Oppdrag som ikke er en ferdig vare. Teksten ligger under 3D-print i Pages CMS. */
function Bestilling() {
  return (
    <section className="mt-16 grid gap-x-16 gap-y-8 border-t border-[#3a3d38] pt-12 lg:grid-cols-2">
      <div>
        <h2 className="text-[28px] text-white md:text-[36px]">{print3d.overskrift}</h2>
        <p className="mt-4">{print3d.ingress}</p>
        <a href={`${rot}#kontakt`} className="knapp ramme mt-6">Spør om 3D-print</a>
      </div>
      <div>
        <ul>{printliste.map((t) => <li key={t} className="border-b border-[#3a3d38] py-2 leading-snug text-white">{t}</li>)}</ul>
        <p className="mt-4">{print3d.pris}</p>
      </div>
    </section>
  );
}

function Fakta({ v }: { v: Vare }) {
  return (
    <ul className="mt-4">
        {v.design && <li className={`py-2.5 ${strek} text-white`}>{v.design}</li>}
        {v.brukt && <li className={`py-2.5 ${strek}`}>Finnes i ett eksemplar. Selges uten garanti. Reklamasjonsretten din etter loven gjelder.</li>}
        <li className={`py-2.5 ${strek}`}>{[v.leveringstid || butikk.produksjon, !v.brukt && butikk.hobby].filter(Boolean).join(' ')}</li>
        {!v.brukt && !v.bildeplate && butikk.materiale && <li className={`py-2.5 ${strek}`}>{butikk.materiale}{butikk.materialer?.length > 0 && (
          <details className="mt-1">
            <summary className="inline-block cursor-pointer list-none text-white underline underline-offset-4 [&::-webkit-details-marker]:hidden">Les om materialene</summary>
            <dl className="mt-2 grid gap-2.5">{butikk.materialer.map((m: { navn: string; tekst: string }) => <div key={m.navn}><dt className="font-semibold text-white">{m.navn}</dt><dd>{m.tekst}</dd></div>)}</dl>
          </details>)}</li>}
        <li className={`py-2.5 ${strek}`}>Sending i posten {(v.valg.length > 1 || v.modell || !fraPris(v)) && 'fra '}{kr(portoFor(v, butikk).ore)}. {butikk.henting_navn}: gratis</li>
        <li className={`py-2.5 ${strek}`}>{betalingsvalg('henting', [v], butikk, false).filter((b) => !b.av).map((b, i) => (i ? b.navn.toLowerCase() : b.navn)).join(', eller ')}</li>
        <li className={`py-2.5 ${strek}`}>{v.tilpasses ? 'Lages spesielt til deg, og har derfor ikke vanlig angrerett' : '14 dagers angrerett'}</li>
      {v.garanti && <li className={`py-2.5 ${strek} text-white`}>{v.garanti}</li>}
      </ul>
  );
}

function Vareside({ v, leggI, kurv, liste, nullstill }: { v: Vare & { html: string }; leggI: (b: Bestilt) => void; kurv: Bestilt[]; liste: Vare[]; nullstill: () => void }) {
  // Statusskiltet har samme figur og samme oppsett i begge utgavene
  const figur = v.status || utgaverAv(v).some((x) => x.status);
  const [vist, setVist] = useState(figur ? v.bilder.length : 0);
  const [skilt, setSkilt] = useState<Statusskilt>({ ...STATUSIDEER[0], vinkel: 'skra' }), [side, setSide] = useState<0 | 1>(0), [panel, setPanel] = useState<{ feil: string | null; hoyde?: [number, number] }>({ feil: null });
  const [stort, setStort] = useState(false);
  const [valg, setValg] = useState(v.valg[0]?.navn ?? '');
  const [antall, setAntall] = useState(1);
  const [lagt, setLagt] = useState(false);
  // Animasjonen kommer først, men ikke hos dem som har bedt om mindre bevegelse
  const [farge, setFarge] = useState(v.farger[0]?.navn ?? '');
  const valgtFarge = v.farger.find((f) => f.navn === farge), fargebilde = valgtFarge?.bilde;
  const grunn = fargebilde ? [fargebilde, ...(valgtFarge?.motiv ? [valgtFarge.motiv] : []), ...v.bilder.filter((b) => !v.farger.some((f) => f.bilde === b))] : v.bilder;
  // Den som har bedt om mindre bevegelse, får stillbildet med samme navn
  const rolig = matchMedia('(prefers-reduced-motion: reduce)').matches, still = (b: string) => (rolig ? b.replace(/(-film-.*)\.webp$/, '$1.jpg') : b), bilder = (v.animasjon ? [v.animasjon, ...grunn] : grunn).map(still);
  const utgave = v.valg.find((x) => x.navn === valg), pris = utgave?.ore ?? v.ore, paa = v.valg.some((x) => x.lager !== undefined) ? utgave?.lager ?? null : v.lager;
  const klart = v.status ? lesStatus(skilt, v.farger) : undefined, skiltfeil = typeof klart === 'string' ? klart : panel.feil ?? '', vinkel: Vinkel = v.status ? skilt.vinkel : valg === 'Flat' ? 'flat' : 'skra';
  const settSkilt = (s: Statusskilt) => { setSkilt(s); setLagt(false); setVist(bilder.length); };
  /** Har utgaven sitt eget bilde, vises det. Går kunden tilbake, vises det første bildet igjen. */
  const velg = (navn: string) => { const b = still(v.valg.find((x) => x.navn === navn)?.bilde ?? ''); setValg(navn); setLagt(false); if (b && bilder.includes(b)) setVist(bilder.indexOf(b)); else if (utgave?.bilde && navn !== valg) setVist(0); };
  // Lignende varer: samme kategori først. Brukt utstyr vises bare sammen med brukt utstyr.
  const lik = (x: Vare) => Number(x.kategorier.some((k) => v.kategorier.includes(k)));
  const andre = liste.filter((x) => x.id !== v.id && !x.utgaveAv && x.id !== v.utgaveAv && x.brukt === v.brukt && !x.utsolgt).sort((a, b) => lik(b) - lik(a)).slice(0, 4);
  const send = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const notat = String(new FormData(e.currentTarget).get('notat') ?? '').trim();
    if (klart && (typeof klart === 'string' || panel.feil !== '')) return;
    leggI({ id: v.id, antall, ...(klart && typeof klart !== 'string' && { skilt: klart }), ...(valg && { valg }), ...(farge && !v.status && { farge }), ...(notat && { notat }) });
    setLagt(true);
  };
  return (
    <>
      <nav aria-label="Du er her" className="text-[15px]">
        <ol className="flex flex-wrap items-center gap-x-2">
          <li><a href="#" className="inline-block py-1.5 text-white underline-offset-4 hover:underline">Nettbutikk</a></li>
          {v.kategorier[0] && <li className="flex gap-2"><span aria-hidden="true" className="py-1.5">/</span><a href={`#kategori/${encodeURIComponent(v.kategorier[0])}`} onClick={nullstill} className="inline-block py-1.5 text-white underline-offset-4 hover:underline">{v.kategorier[0]}</a></li>}
          <li className="flex gap-2 max-sm:hidden" aria-current="page"><span aria-hidden="true" className="py-1.5">/</span><span className="py-1.5">{v.tittel}</span></li>
        </ol>
      </nav>
      {egen(v) && !v.status && venter(v.apner) && <p className="mt-4 rounded-md bg-[#33372f] px-5 py-3.5 text-white">Kan bestilles fra {apningsdag(v.apner)}. Du kan prøve deg fram nå, og det du legger i handlekurven, ligger klart i denne nettleseren.</p>}
      {egen(v) && !v.status ? (
        <Suspense fallback={<p className="mt-10 min-h-[60vh]">Åpner {v.kart ? 'kartet' : v.modell ? 'opplastingen' : 'skiltbyggeren'} …</p>}>
          {v.modell ? <Modellbygger v={v} leggI={leggI} kurv={kurv} /> : v.kart ? <Kartvelger v={v} leggI={leggI} /> : v.fare ? <Farebygger v={v} leggI={leggI} /> : v.vei ? <Veibygger v={v} leggI={leggI} /> : v.bil ? <Bilbygger v={v} leggI={leggI} /> : <Skiltbygger v={v} leggI={leggI} />}
          {v.bilder.length > 1 && (
            <section aria-label="Bilder av skilt" className="mt-10">
              <h2 className="text-white text-2xl">{v.vei || v.bil ? 'Eksempler' : 'Ferdig printet'}</h2>
              <ul className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-3">
                {v.bilder.map((b, i) => <li key={b}><button type="button" onClick={() => { setVist(i); setStort(true); }} aria-label={`Vis bilde ${i + 1} større`} className="block w-full cursor-zoom-in overflow-hidden rounded-md"><img src={bilde(b)} alt="" loading="lazy" className="w-full aspect-[4/3] object-cover" /></button></li>)}
              </ul>
              <Bildevisning visning={stort ? { bilder: v.bilder.map(bilde), nr: vist, tittel: v.tittel } : null} sett={(n) => { setStort(!!n); if (n) setVist(n.nr); }} />
            </section>
          )}
          <div className="mt-10 grid lg:grid-cols-[1.35fr_1fr] gap-x-16 gap-y-6"><Tekst html={v.html} /><Fakta v={v} /></div>
        </Suspense>
      ) : <div className={`mt-4 ${figur ? 'flex flex-col lg:grid' : 'grid grid-cols-1 items-start gap-y-8'} lg:grid-cols-[1.35fr_1fr] ${figur ? 'lg:items-start lg:gap-y-8' : 'lg:grid-rows-[auto_1fr]'} gap-x-16`}>
        <div className={figur ? 'min-w-0 max-lg:contents lg:sticky lg:top-24' : 'min-w-0'}>
          {figur && vist === bilder.length && (
            <>
              <div className={v.status ? 'max-lg:sticky max-lg:top-16 max-lg:-mt-2 z-10 max-lg:-mx-5 max-lg:bg-[#1b1d1a] max-lg:px-5 max-lg:py-2' : ''}><Suspense fallback={<div className="w-full aspect-[4/3] rounded-md bg-[#dcdbd7]" />}><Statusfigur v={v} s={v.status ? skilt : undefined} vinkel={vinkel} side={side} sett={setSide} tekster={v.status ? skilt.tekst : ['Vask pågår', 'Skittent']} meld={(feil, hoyde) => setPanel({ feil, hoyde })} /></Suspense></div>
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3 text-[15px]"><button type="button" onClick={() => setSide(side ? 0 : 1)} className="min-h-10 cursor-pointer rounded-full border border-[#777b73] px-4 text-white hover:border-white">Skyv til den andre siden</button><span>10,4 × 3,4 cm</span></div>
            </>
          )}
          {vist === bilder.length && v.modell3d && <Suspense fallback={<div className="w-full aspect-[4/3] rounded-md bg-[#282b26]" />}><Modell3D key={v.id} fil={bilde(v.modell3d)} tittel={v.tittel} /></Suspense>}
          {bilder[vist] && (
            <button type="button" onClick={() => setStort(true)} aria-label={`Vis bildet av ${v.tittel} større`} className="relative block w-full cursor-zoom-in">
              <img src={bilde(bilder[vist])} alt={v.tittel} className="w-full aspect-[4/3] object-contain rounded-md bg-[#282b26]" />
              {kanKjopes(v) && <Snart apner={v.apner} stor />}
            </button>
          )}
          <Bildevisning visning={stort ? { bilder: bilder.map(bilde), nr: vist, tittel: v.tittel } : null} sett={(n) => { setStort(!!n); if (n) setVist(n.nr); }} />
          {(bilder.length > 1 || v.modell3d) && (
            <div className="mt-3 flex flex-wrap gap-3">
              {figur && <button onClick={() => setVist(bilder.length)} aria-label="Vis skiltet med skyver" aria-pressed={vist === bilder.length} className={`w-24 aspect-[4/3] overflow-hidden rounded cursor-pointer border-2 ${vist === bilder.length ? 'border-white' : 'border-transparent'}`}><Suspense fallback={null}><Statusmini v={v} s={v.status ? skilt : undefined} vinkel={vinkel} /></Suspense></button>}
              {bilder.map((b, i) => (
                <button key={b} onClick={() => setVist(i)} aria-label={`Vis bilde ${i + 1}`} aria-pressed={i === vist} className={`w-24 aspect-[4/3] overflow-hidden rounded cursor-pointer border-2 ${i === vist ? 'border-white' : 'border-transparent'}`}>
                  <img src={bilde(b)} alt="" className="size-full object-cover" />
                </button>
              ))}
              {v.modell3d && <button onClick={() => setVist(bilder.length)} aria-pressed={vist === bilder.length} className={`grid w-24 aspect-[4/3] cursor-pointer place-content-center justify-items-center gap-0.5 rounded border-2 bg-[#33372f] text-[15px] leading-none text-white ${vist === bilder.length ? 'border-white' : 'border-transparent hover:bg-[#444940]'}`}><Rotate3d size={24} aria-hidden="true" />Snu i 3D</button>}
            </div>
          )}
        </div>
        <form onSubmit={send} className={figur ? 'min-w-0 max-lg:mt-8' : 'min-w-0 lg:row-span-2 lg:sticky lg:top-24'}>
          <h1 className="text-white text-[32px] md:text-[40px]">{v.tittel}</h1>
          <p className="mt-3 text-lg leading-snug">{v.kort}</p>
          <p className="mt-4 text-[28px] font-semibold text-white" aria-live="polite">{pris ? kr(stykkpris(v, pris, antall)) : 'Pris etter avtale'}{rabattFor(v, antall) > 0 && <span className="text-lg font-normal"> per stk., {rabattFor(v, antall)} % rabatt</span>}</p>
          {pris > 0 && v.rabatt.length > 0 && (
            <ul className="mt-3 text-white" aria-label="Mengderabatt">
              {v.rabatt.map((r, i) => <li key={r.fra} className={rabattFor(v, antall) === r.prosent ? 'font-semibold' : ''}>{v.rabatt[i + 1] ? `${r.fra}–${v.rabatt[i + 1].fra - 1} stk.` : `${r.fra} stk. eller flere`}: {r.prosent} % rabatt, {kr(stykkpris(v, pris, r.fra))} per stk.</li>)}
            </ul>
          )}
          <Utgaver v={v} />
          {v.status && <Suspense fallback={<p className="mt-6 min-h-96" />}><Statusvalg v={v} s={skilt} sett={settSkilt} vis={setSide} feil={skiltfeil} hoyde={panel.hoyde} /></Suspense>}
          {figur && <Vinkelvalg vinkel={vinkel} sett={(x) => { if (v.status) settSkilt({ ...skilt, vinkel: x }); else { setValg(x === 'flat' ? 'Flat' : 'Skrå'); setLagt(false); setVist(bilder.length); } }} />}
          {!figur && v.valg.length > 0 && (
            <fieldset className="mt-6">
              <legend className="font-semibold text-white">{v.valgNavn}</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {v.valg.map((x) => (
                  <label key={x.navn} className={`rounded-md border px-4 py-2.5 cursor-pointer has-focus-visible:outline-2 outline-offset-2 outline-white ${x.navn === valg ? 'bg-white text-black border-white' : 'border-[#777b73] text-white'}`}>
                    <input type="radio" name="valg" className="sr-only" checked={x.navn === valg} onChange={() => velg(x.navn)} />{x.navn}{v.omkrets && <span className="block text-[15px] leading-snug">{maalIn(x.navn).map((d) => Math.round(d * Math.PI)).join(' til ')} mm rundt</span>}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          {utgave?.om && <p className="mt-3 rounded-md bg-[#33372f] px-4 py-3 text-white" aria-live="polite">{utgave.om}</p>}
          {v.omkrets && <Omkrets v={v} sett={velg} />}
          {!v.status && v.farger.length > 0 && (
            <fieldset className="mt-6">
              <legend className="font-semibold text-white">{v.fargeNavn}</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {v.farger.map((f) => (
                  <label key={f.navn} className={`inline-flex items-center gap-2.5 rounded-md border px-3.5 py-2.5 cursor-pointer has-focus-visible:outline-2 outline-offset-2 outline-white ${f.navn === farge ? 'bg-white text-black border-white' : 'border-[#777b73] text-white'}`}>
                    <input type="radio" name="farge" className="sr-only" checked={f.navn === farge} onChange={() => { setFarge(f.navn); setVist(0); setLagt(false); }} />{f.mini ? <img src={bilde(f.mini)} alt="" width={44} height={44} className="-my-1 -ml-1.5 size-11 rounded object-cover" /> : <span aria-hidden="true" className="size-4 rounded-full border border-[#8d8f88]" style={{ background: f.hex }} />}{f.navn}
                  </label>
                ))}
              </div>
              {(() => { const om = v.farger.find((f) => f.navn === farge)?.om; return om && <p className="mt-3" aria-live="polite">{om}</p>; })()}
            </fieldset>
          )}
          {v.sporsmal && (
            <label className="mt-6 block font-semibold text-white">{v.sporsmal}
              <textarea name="notat" required maxLength={500} rows={3} onChange={() => setLagt(false)} className={`${felt} mt-2 font-normal`} />
            </label>
          )}
          {paa === null && kanKjopes(v) && (figur || v.valg.some((x) => x.lager !== undefined)) && <p className="mt-6 text-white" aria-live="polite">Lages på bestilling</p>}
          {paa !== null && kanKjopes(v) && <p className="mt-6 text-white" aria-live="polite">{lagertekst(paa, antall)}</p>}
          {kanKjopes(v) && venter(v.apner) ? <p className="mt-6 rounded-md bg-[#33372f] px-5 py-3.5 text-white">Kan bestilles fra {apningsdag(v.apner)}.</p> : kanKjopes(v) ? (
            <div className="mt-5 flex flex-wrap items-center gap-4">
              <Antall verdi={antall} sett={(n) => { setAntall(n); setLagt(false); }} navn={v.tittel} maks={maksAntall(v)} />
              {antall > 1 && pris > 0 && <span className="text-lg text-white" aria-live="polite">{kr(stykkpris(v, pris, antall) * antall)}</span>}
              {lagt
                ? <a href="#kurv" className="knapp fylt">Gå til handlekurven</a>
                : <button disabled={v.status && (!!skiltfeil || panel.feil === null)} className="knapp fylt disabled:opacity-50 disabled:cursor-default">Legg i handlekurven</button>}
            </div>
          ) : !pris && !v.utsolgt ? (
            <>
              <p className="mt-6">Ta kontakt i kontaktskjemaet, så får du en pris.</p>
              <a href={`${rot}#kontakt`} onClick={() => { try { sessionStorage.setItem('laviso-melding', `Hei! Jeg ønsker pris på: ${v.tittel}\n\n${v.foresporsel}`.trim() + '\n'); } catch { /* skjemaet åpnes da tomt */ } }} className="knapp mt-4 fylt">Spør om pris</a>
            </>
          ) : <p className="mt-7 font-semibold text-white">{v.utsolgt ? (v.brukt ? 'Solgt' : 'Utsolgt') : 'Kan ikke kjøpes nå'}</p>}
          <p role="status" className="mt-3 min-h-7">{lagt && 'Lagt i handlekurven.'}</p>
          {!figur && <Fakta v={v} />}
        </form>
        <section aria-labelledby="om-varen" className={`min-w-0 lg:mt-2 ${figur ? 'max-lg:mt-8' : ''}`}>
          <h2 id="om-varen" className="text-2xl text-white">Om varen</h2>
          <div className="mt-4 max-w-[42em]"><Tekst html={v.html} /></div>
        </section>
        {figur && <Fakta v={v} />}
      </div>}
      {andre.length > 0 && (
        <section aria-labelledby="lignende" className={`mt-16 pt-10 ${strek}`}>
          <h2 id="lignende" className="mb-5 text-2xl text-white">Andre varer</h2>
          <Rutenett varer={andre} fire />
        </section>
      )}
    </>
  );
}

/** Vipps sin egen knapp. Laster den ikke, vises en vanlig knapp. */
function VippsKnapp({ klikk }: { klikk: () => void }) {
  const [klar, setKlar] = useState<boolean>();
  useEffect(() => {
    const ferdig = () => setKlar(!!customElements.get('vipps-mobilepay-button'));
    if (customElements.get('vipps-mobilepay-button')) return ferdig();
    const s = document.createElement('script');
    s.src = 'https://cdn.vippsmobilepay.com/js/button/button.js';
    s.onload = () => customElements.whenDefined('vipps-mobilepay-button').then(ferdig);
    s.onerror = ferdig;
    document.head.append(s);
    const t = setTimeout(ferdig, 4000);
    return () => clearTimeout(t);
  }, []);
  const Knapp = 'vipps-mobilepay-button' as any;
  if (klar) return <Knapp brand="vipps" language="no" variant="primary" verb="pay" rounded="true" stretched="true" onClick={klikk} />;
  return <button type="button" disabled={klar === undefined} onClick={klikk} className="knapp w-full fylt">Betal med Vipps</button>;
}

function Kurv({ kurv, levering, sett, status }: { kurv: Bestilt[]; levering: Levering; sett: (k: Bestilt[], l?: Levering) => void; status?: Status | null }) {
  const [godtatt, setGodtatt] = useState(false);
  const [feil, setFeil] = useState('');
  const [sender, setSender] = useState(false);
  const [onsket, setOnsket] = useState<Betaling>();
  const [over18, setOver18] = useState(false);
  const [kunde, setKunde] = useState({ navn: '', epost: '', telefon: '', adresse: '', postnr: '', sted: '' });
  const skjema = useRef<HTMLFieldSetElement>(null);
  if (!kurv.length) return <><h1 className="stor">Handlekurven er tom</h1><a href="#" className="knapp mt-7 fylt">Se varene</a></>;
  const u = regnUt(kurv, levering, varer, butikk);
  const { frakt: post, fraktnavn } = regnUt(kurv, 'post', varer, butikk);
  const maater = betalingsvalg(levering, kurv.map((b) => varer.find((v) => v.id === b.id)!), butikk, !!status?.vipps), kan = maater.filter((m) => !m.av);
  const betaling = (kan.find((m) => m.id === onsket) ?? kan[0])?.id, selv = betaling === 'faktura' || betaling === 'henting';
  const betal = async () => {
    if (sender) return;
    if (u.feil.length) return setFeil(`${u.feil.join(' ')} Fjern varen for å bestille resten nå.`);
    if (selv) { const f = [...skjema.current!.querySelectorAll('input')].find((x) => !x.reportValidity()); if (f) return; }
    if (betaling === 'faktura' && !over18) return setFeil('Kryss av for at du er over 18 år.');
    if (!godtatt) return setFeil('Kryss av for salgsvilkårene først.');
    setFeil(''); setSender(true);
    try {
      // Skilt lagres med 3MF-fil og bilde før betalingen starter
      const linjer: Bestilt[] = [];
      for (const b of kurv) {
        const v = varer.find((x) => x.id === b.id)!;
        if (!egen(v)) { linjer.push(b); continue; }
        if (v.modell) { linjer.push({ id: b.id, antall: 1, skiltId: await (await import('./modell/Modellbygger')).sendModell(b, api) }); continue; }
        const filer = await (v.kart ? await import('./kart/Kartvelger') : v.fare ? await import('./skilt/Farebygger') : v.vei || v.bil ? await import('./skilt/Veibygger') : v.status ? await import('./skilt/Statusbygger') : await import('./skilt/Skiltbygger')).lagFiler(v, b);
        linjer.push({ id: b.id, valg: b.valg, antall: b.antall, skiltId: (await api('skilt', { id: b.id, valg: b.valg, skilt: b.skilt, utsnitt: b.utsnitt, ...filer })).id });
      }
      location.href = (await api('ordre', { linjer, levering, godtatt, sum: u.sum, betaling, ...(selv && { kunde }), ...(betaling === 'faktura' && { over18 }) })).url;
    }
    catch (e) { setFeil((e as Error).message); setSender(false); }
  };
  return (
    <>
      <Tilbake>Handle mer</Tilbake>
      <h1 className="stor mt-6">Handlekurv</h1>
      <div className="mt-8 grid lg:grid-cols-[1.4fr_1fr] gap-x-16 gap-y-10 items-start">
        <ul>
          {kurv.map((b, i) => {
            const v = varer.find((x) => x.id === b.id)!;
            const l = regnUt([b], levering, varer, butikk);
            return (
              <li key={i} className={`py-5 ${strek} grid grid-cols-[88px_1fr] sm:grid-cols-[120px_1fr] gap-x-5`}>
                {egen(v) ? <Suspense fallback={<span />}>{v.modell ? <Modellbilde v={v} b={b} /> : v.kart ? <Kartbilde v={v} b={b} /> : v.fare ? <Farebilde v={v} b={b} /> : v.vei || v.bil ? <Veibilde v={v} b={b} /> : v.status ? <Statusbilde v={v} b={b} /> : <Skiltbilde v={v} b={b} />}</Suspense> : <img src={bilde(l.linjer[0]?.bilde ?? v.bilder[0])} alt="" className="w-full aspect-[4/3] object-cover rounded bg-[#282b26]" />}
                <div>
                  <div className="flex items-start justify-between gap-3 text-white">
                    <a href={`#vare/${v.id}`} className="font-semibold text-lg leading-snug hover:underline underline-offset-4">{v.tittel}</a>
                    <span className="shrink-0">{l.feil.length ? '' : kr(l.varesum)}</span>
                  </div>
                  {(b.valg || b.farge) && <p>{[b.valg, v?.bildeplate ? b.farge : b.farge?.toLowerCase()].filter(Boolean).join(', ')}</p>}
                  {!!l.linjer[0]?.rabatt && <p>{kr(l.linjer[0].ore)} per stk., {l.linjer[0].rabatt} % mengderabatt</p>}
                  {egen(v) && l.linjer[0] && <p className="break-words">{l.linjer[0].notat}</p>}
                  {b.notat && <p className="break-words">{b.notat}</p>}
                  {status?.lager?.[lagerId(v, b.valg)] !== undefined && <p className="text-[15px]">{lagertekst(status.lager[lagerId(v, b.valg)], b.antall)}</p>}
                  {v.tilpasses && <p className="text-[15px]">Lages spesielt til deg, uten angrerett</p>}
                  {l.feil.map((f) => <p key={f} className="text-[#ff8a7d]">{f}</p>)}
                  <div className="mt-3 flex items-center gap-4">
                    <Antall verdi={b.antall} sett={(n) => sett(kurv.map((x, j) => (j === i ? { ...x, antall: n } : x)))} navn={v.tittel} maks={maksAntall(v)} />
                    <button onClick={() => sett(kurv.filter((_, j) => j !== i))} className="inline-flex items-center gap-1 min-h-11 text-white cursor-pointer hover:underline underline-offset-4"><X size={17} /> Fjern</button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
        <div className="lg:sticky lg:top-24">
          <fieldset>
            <legend className="text-xl font-semibold text-white">Levering</legend>
            {([['post', 'Sending i posten', post, `${fraktnavn}, ${fraktnavn.endsWith('liten') ? 'til postkassen' : 'til hentestedet ditt'}${betaling === 'vipps' ? '. Adressen henter vi fra Vipps' : ''}.`], ['henting', butikk.henting_navn, 0, butikk.henting_tekst]] as const).map(([id, navn, pris, om]) => (
              <label key={id} className="mt-3 flex gap-3 cursor-pointer">
                <input type="radio" name="levering" checked={levering === id} onChange={() => sett(kurv, id)} className="mt-1 size-5 shrink-0 accent-gronn" />
                <span className="grow"><span className="flex justify-between gap-3 text-white"><span>{navn}</span><span>{pris ? kr(pris) : 'Gratis'}</span></span><span className="block text-[15px] leading-snug">{om}</span></span>
              </label>
            ))}
          </fieldset>
          <fieldset className="mt-8">
            <legend className="text-xl font-semibold text-white">Betaling</legend>
            {maater.map(({ id, navn, om, av }) => {
              return (
                <label key={id} className={`mt-3 flex gap-3 ${av ? '' : 'cursor-pointer'}`}>
                  <input type="radio" name="betaling" disabled={av} checked={betaling === id} onChange={() => { setOnsket(id); setFeil(''); }} className="mt-1 size-5 shrink-0 accent-gronn disabled:opacity-40" />
                  <span><span className={`block ${av ? '' : 'text-white'}`}>{navn}</span><span className="block text-[15px] leading-snug">{om}</span></span>
                </label>
              );
            })}
          </fieldset>
          {selv && (
            <fieldset ref={skjema} className="mt-6 grid gap-4">
              <legend className="mb-3 font-semibold text-white">{betaling === 'faktura' ? 'Hvem skal ha fakturaen?' : 'Hvem skal hente?'}</legend>
              {([['navn', 'Navn', 'text', 'name', 100], ['epost', 'E-post', 'email', 'email', 200], ['telefon', 'Mobilnummer', 'tel', 'tel', 30], ...(betaling === 'faktura' ? [['adresse', 'Adresse', 'text', 'street-address', 150], ['postnr', 'Postnummer', 'text', 'postal-code', 4], ['sted', 'Poststed', 'text', 'address-level2', 60]] as const : [])] as const).map(([id, navn, type, ac, maks]) => (
                <label key={id} className="block text-white">{navn}<input type={type} name={id} autoComplete={ac} required maxLength={maks} {...(id === 'postnr' && { pattern: '[0-9]{4}', inputMode: 'numeric' as const, title: 'Fire siffer' })} value={kunde[id]} onChange={(e) => setKunde({ ...kunde, [id]: e.target.value })} className={`${felt} mt-1.5`} /></label>
              ))}
              <p className="text-[15px]">{betaling === 'faktura' ? levering === 'post' ? 'Varen sendes til denne adressen.' : 'Adressen står på fakturaen.' : 'Brukes til å bekrefte bestillingen og avtale henting.'}</p>
              {betaling === 'faktura' && <label className="flex gap-3 cursor-pointer"><input type="checkbox" checked={over18} onChange={(e) => { setOver18(e.target.checked); setFeil(''); }} className="mt-1 size-5 shrink-0 accent-gronn" /><span>Jeg er over 18 år.</span></label>}
            </fieldset>
          )}
          <dl className={`mt-6 pt-4 ${strek} grid grid-cols-[1fr_auto] gap-y-1.5`}>
            <dt>Varer</dt><dd className="text-right">{kr(u.varesum)}</dd>
            <dt>Frakt</dt><dd className="text-right">{kr(u.frakt)}</dd>
            <dt className="mt-2 text-xl font-semibold text-white">Totalt</dt><dd className="text-right mt-2 text-xl font-semibold text-white">{kr(u.sum)}</dd>
          </dl>
          {Number(butikk.mva) > 0 && <p className="text-[15px]">Inkludert {butikk.mva} % mva</p>}
          <label className="mt-5 flex gap-3 cursor-pointer">
            <input type="checkbox" checked={godtatt} onChange={(e) => { setGodtatt(e.target.checked); setFeil(''); }} className="mt-1 size-5 shrink-0 accent-gronn" />
            <span>Jeg har lest <a href={vilkarside} target="_blank" className="text-white underline underline-offset-4">salgsvilkårene og informasjonen om angrerett</a>, og godtar vilkårene.</span>
          </label>
          <div className="mt-5">
            {status?.apen ? (sender ? <p role="status" className="py-3 text-white">{selv ? 'Sender bestillingen …' : 'Åpner Vipps …'}</p> : selv ? <button type="button" onClick={betal} className="knapp w-full fylt">{betaling === 'faktura' ? 'Bestill og betal med faktura' : 'Bestill og betal ved henting'}</button> : <VippsKnapp klikk={betal} />)
              : <button disabled className="knapp w-full bg-[#333630] text-[#b4b8b0] cursor-default!">{status === undefined ? 'Et øyeblikk …' : 'Bestilling er ikke åpnet ennå'}</button>}
            {status && !status.apen && <p className="mt-3">{butikk.apning}</p>}
          </div>
          <p role="alert" className="mt-3 text-[#ff8a7d] empty:hidden">{feil}</p>
          <p className="mt-3 text-[15px]">{betaling === 'faktura' ? 'Bestillingen er bindende. Du betaler når du har fått fakturaen.' : betaling === 'henting' ? 'Bestillingen er bindende. Du betaler når du henter varen.' : 'Du forplikter deg til å betale når du godkjenner i Vipps. Beløpet trekkes først når varen er sendt eller hentet.'}</p>
        </div>
      </div>
    </>
  );
}

const overskrifter: Record<string, [string, string]> = {
  OPPRETTET: ['Venter på Vipps', 'Godkjenn betalingen i Vipps-appen. Siden oppdateres av seg selv.'],
  RESERVERT: ['Takk for bestillingen!', 'Beløpet er reservert i Vipps og trekkes når varen er sendt eller hentet.'],
  FULLFORT: ['Ordren er levert', 'Beløpet er trukket i Vipps.'],
  AVBRUTT: ['Betalingen ble avbrutt', 'Du er ikke belastet. Varene ligger fortsatt i handlekurven.'],
  KANSELLERT: ['Ordren er kansellert', 'Reservasjonen er slettet, og du er ikke belastet.'],
  REFUNDERT: ['Ordren er betalt tilbake', 'Hele beløpet er betalt tilbake i Vipps.'],
};

function Ordrestatus({ id, tomKurv }: { id: string; tomKurv: () => void }) {
  const [o, setO] = useState<any>();
  const [feil, setFeil] = useState('');
  useEffect(() => {
    let stopp = false, runde = 0, t = 0;
    const hent = async () => {
      try {
        const d = await api(`ordre/${encodeURIComponent(id)}`);
        if (stopp) return;
        setO(d); setFeil('');
        if (d.status === 'RESERVERT') tomKurv();
        if (d.status === 'OPPRETTET' && runde++ < 200) t = window.setTimeout(hent, runde < 40 ? 2500 : 8000);
      } catch (e) {
        if (stopp) return;
        setFeil((e as Error).message);
        if (runde++ < 5) t = window.setTimeout(hent, 5000);
      }
    };
    hent();
    return () => { stopp = true; clearTimeout(t); };
  }, [id]);
  if (!o) return <h1 className="stor" role="status">{feil || 'Henter ordren …'}</h1>;
  const her = o.betaling === 'henting', fakt = o.betaling === 'faktura', [tittel, vippsOm] = overskrifter[o.status] ?? ['Ordre', ''];
  const om = fakt ? ({ RESERVERT: butikk.betal_faktura_tekst, FULLFORT: o.betalt ? 'Fakturaen er betalt.' : 'Her er fakturaen.', KANSELLERT: 'Du skal ikke betale noe.', REFUNDERT: 'Hele beløpet er betalt tilbake.' } as Record<string, string>)[o.status] ?? '' : !her ? vippsOm : ({ RESERVERT: `Du betaler ${kr(o.sum)} når du henter. ${butikk.betal_henting_tekst}`, FULLFORT: 'Varen er hentet og betalt.', KANSELLERT: 'Du er ikke belastet.', REFUNDERT: 'Hele beløpet er betalt tilbake.' } as Record<string, string>)[o.status] ?? '';
  return (
    <div className="max-w-[640px]">
      <h1 className="stor" role="status">{tittel}</h1>
      <p className="mt-4 text-lg">{om}</p>
      {fakt && o.status === 'FULLFORT' && !o.betalt && o.faktura && <ul className="mt-6 rounded-lg border border-[#777b73] p-5 text-lg text-white [&>li]:py-0.5">{o.faktura.map((x: string) => <li key={x}>{x}</li>)}</ul>}
      <p className="mt-6 text-white">Ordrenummer: <strong className="break-all">{o.ref}</strong></p>
      <ul className="mt-4">
        {o.linjer.map((l: any, i: number) => <li key={i} className={`py-2.5 ${strek} flex justify-between gap-4`}><span>{l.antall} × {l.tittel}{l.valg && `, ${l.valg}`}</span><span className="shrink-0">{kr(l.sum)}</span></li>)}
        <li className={`py-2.5 ${strek} flex justify-between gap-4`}><span>{o.levering === 'post' ? 'Sending i posten' : butikk.henting_navn}</span><span>{kr(o.frakt)}</span></li>
        <li className={`py-2.5 ${strek} flex justify-between gap-4 font-semibold text-white`}><span>Totalt</span><span>{kr(o.sum)}</span></li>
      </ul>
      {o.levering === 'henting' && o.status === 'RESERVERT' && <p className="mt-4">{butikk.henting_tekst}</p>}
      <a href={o.status === 'AVBRUTT' ? `${shop}#kurv` : shop} className="knapp mt-7 fylt">{o.status === 'AVBRUTT' ? 'Tilbake til handlekurven' : 'Til nettbutikken'}</a>
    </div>
  );
}

function Vilkar() {
  return (
    <div className="max-w-[720px]">
      <Tilbake til={shop}>Nettbutikken</Tilbake>
      <h1 className="stor mt-6">Salgsvilkår</h1>
      <p className="mt-4 text-lg">Gjelder når du som forbruker handler i nettbutikken på laviso.no.</p>
      <p className="mt-3"><a href={`${rot}dokumenter/salgsvilkar.pdf`} className="text-white underline underline-offset-4">Åpne vilkårene som PDF</a></p>
      <section className="mt-10">
        <h2 id="parter" className="text-white text-2xl">1. Parter</h2>
        <p className="mt-3">Selger er:</p>
        <address className="not-italic whitespace-pre-line text-white">{selgerLinjer(butikk).join('\n')}</address>
        <p className="mt-3">Kjøper er den som bestiller i nettbutikken.</p>
      </section>
      {kapitler.map(([id, navn], i) => (
        <section key={id} className="mt-10">
          <h2 id={id} className="text-white text-2xl">{i + 2}. {navn}</h2>
          <div className="mt-3"><Tekst html={vilkar[`${id}_html`] ?? ''} /></div>
          {id === 'angrerett' && <a href={`${shop}#angre`} className="knapp mt-5 ramme">Angre et kjøp</a>}
          {id === 'angreskjema' && <a href={`${rot}dokumenter/angreskjema.pdf`} className="knapp mt-5 ramme">Åpne angreskjema (PDF)</a>}
        </section>
      ))}
    </div>
  );
}

function Angre({ status }: { status?: Status | null }) {
  const [svar, setSvar] = useState<any>();
  const [feil, setFeil] = useState('');
  const [sender, setSender] = useState(false);
  const send = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSender(true); setFeil('');
    try { setSvar(await api('angre', Object.fromEntries(new FormData(e.currentTarget)))); } catch (x) { setFeil((x as Error).message); }
    setSender(false);
  };
  if (svar) return <div className="max-w-[600px]" role="status"><h1 className="stor">Meldingen er mottatt</h1><p className="mt-5 text-lg">Den ble mottatt {svar.mottatt}. {svar.sendt ? 'Du får en bekreftelse på e-post.' : 'Ta gjerne vare på et bilde av denne siden.'} Du blir kontaktet om retur og tilbakebetaling.</p></div>;
  return (
    <form onSubmit={send} className="max-w-[600px]">
      <Tilbake til={vilkarside}>Vilkår og angrerett</Tilbake>
      <h1 className="stor mt-6">Angre et kjøp</h1>
      <p className="mt-4 text-lg">Du har 14 dager fra du fikk varen. Du trenger ikke oppgi grunn.</p>
      {[['ref', 'Ordrenummer', 'text', 'off'], ['navn', 'Navn', 'text', 'name'], ['epost', 'E-post', 'email', 'email']].map(([n, t, type, ac]) => (
        <label key={n} className="mt-5 block font-semibold text-white">{t}<input name={n} type={type} required autoComplete={ac} className={`${felt} mt-1.5 font-normal`} /></label>
      ))}
      <label className="mt-5 block font-semibold text-white">Hvilke varer gjelder det?<textarea name="melding" rows={3} maxLength={1000} placeholder="La stå tomt hvis det gjelder hele ordren" className={`${felt} mt-1.5 font-normal`} /></label>
      <button disabled={sender || !status} className="knapp mt-6 fylt disabled:opacity-50">Bekreft at jeg angrer kjøpet</button>
      {status === null && <p className="mt-3">Skjemaet virker når nettbutikken er åpnet.</p>}
      <p role="alert" className="mt-3 text-[#ff8a7d] empty:hidden">{feil}</p>
    </form>
  );
}

function Butikk() {
  const [hash, setHash] = useState(location.hash.slice(1));
  const [{ kurv, levering }, setKurv] = useState(lager.les);
  const [status, setStatus] = useState<Status | null>(); // null: ingen butikkserver her
  const [valg, setValg] = useState<Utvalg>(() => ({ sok: location.hash.startsWith('#sok/') ? decodeURIComponent(location.hash.slice(5)) : '', sorter: 'anbefalt', filtre: [] }));
  const plassering = useRef(0); // hvor langt ned i lista kunden var før en vare ble åpnet
  const ordre = new URLSearchParams(location.search).get('ordre');
  useEffect(() => {
    const endret = () => setHash(location.hash.slice(1));
    const annenFane = (e: StorageEvent) => { if (e.key === 'laviso-kurv') setKurv(lager.les()); };
    addEventListener('hashchange', endret);
    addEventListener('storage', annenFane);
    api('butikk').then((s) => setStatus(typeof s.apen === 'boolean' ? s : null)).catch(() => setStatus(null));
    return () => { removeEventListener('hashchange', endret); removeEventListener('storage', annenFane); };
  }, []);
  // Tilbake fra en vare: samme sted i lista. Ellers begynner siden øverst.
  const erListe = (h: string) => !h || h.startsWith('kategori/') || h.startsWith('sok/');
  const forrige = useRef(hash);
  useEffect(() => { if (!erListe(hash)) return; const husk = () => { if (erListe(location.hash.slice(1))) plassering.current = scrollY; }; addEventListener('scroll', husk, { passive: true }); return () => removeEventListener('scroll', husk); }, [hash]);
  useLayoutEffect(() => {
    const fra = forrige.current; forrige.current = hash;
    if (paaVilkar || fra === hash) return;
    window.scrollTo({ top: erListe(hash) && !erListe(fra) ? plassering.current : 0, behavior: 'instant' });
  }, [hash]);
  const settValg = (u: Partial<Utvalg>) => setValg((x) => ({ ...x, ...u }));
  /** Lenker til hele butikken eller en kategori begynner uten gammelt søk og filter */
  const nullstill = () => settValg({ sok: '', filtre: [] });
  /** Søk går alltid i hele butikken */
  const settSok = (sok: string) => { settValg({ sok }); if (!paaVilkar && hash) { plassering.current = 0; location.hash = ''; } };
  const ute = status !== undefined && (!status?.apen || status.test);
  useEffect(() => {
    if (!ute) return;
    const m = Object.assign(document.createElement('meta'), { name: 'robots', content: 'noindex' });
    document.head.append(m);
    return () => m.remove();
  }, [ute]);
  const sett = (k: Bestilt[], l: Levering = levering) => { lager.skriv({ kurv: k, levering: l }); setKurv({ kurv: k, levering: l }); };
  const leggI = (b: Bestilt) => {
    const i = kurv.findIndex((x) => x.id === b.id && x.valg === b.valg && x.farge === b.farge && x.notat === b.notat && JSON.stringify([x.skilt, x.utsnitt, x.modell, x.filId]) === JSON.stringify([b.skilt, b.utsnitt, b.modell, b.filId]));
    sett(i < 0 ? [...kurv, b] : kurv.map((x, j) => (j === i ? { ...x, antall: Math.min(maksAntall(varer.find((v) => v.id === b.id)!), x.antall + b.antall) } : x)));
  };
  const antall = kurv.reduce((s, b) => s + b.antall, 0);
  const liste = varer.map((v) => {
    // Har utgavene hvert sitt lager, viser kortet hvor mange det er til sammen
    const valg = v.valg.map(({ lager: l, ...x }): Valg => { const n = l === undefined ? undefined : status?.lager?.[lagerId(v, x.navn)]; return n === undefined ? x : { ...x, lager: n }; }), delt = valg.filter((x) => x.lager !== undefined);
    return { ...v, valg, utsolgt: v.utsolgt || !!status?.solgt?.includes(v.id), lager: delt.length ? delt.reduce((s, x) => s + x.lager!, 0) : v.lager === null ? null : status?.lager?.[v.id] ?? null };
  });
  const vare = hash.startsWith('vare/') ? liste.find((v) => v.id === decodeURIComponent(hash.slice(5))) : undefined;

  const kategori = hash.startsWith('kategori/') ? kategorier.find((k) => encodeURIComponent(k) === hash.slice(9) || k === hash.slice(9)) : undefined;

  const forsiden = !paaVilkar && !vare && !['kurv', 'angre'].includes(hash) && !(ordre && !hash);
  let innhold: ReactNode;
  if (paaVilkar) innhold = <Vilkar />;
  else if (hash === 'kurv') innhold = <Kurv {...{ kurv, levering, sett, status }} />;
  else if (hash === 'angre') innhold = <Angre status={status} />;
  else if (vare) innhold = <Vareside key={vare.id} v={vare} leggI={leggI} kurv={kurv} liste={liste} nullstill={nullstill} />;
  else if (ordre && !hash) innhold = <Ordrestatus id={ordre} tomKurv={() => sett([])} />;
  else innhold = (
    <>
      <h1 className="text-white text-[32px] md:text-[44px]">{kategori ?? butikk.overskrift}</h1>
      {!kategori && <p className="mt-3 max-w-[36em] sm:text-lg leading-snug">{butikk.ingress}</p>}
      <div className="mt-5 md:hidden"><Sokefelt id="sok-mobil" verdi={valg.sok} sett={settSok} /></div>
      {!kategori && <Fordeler vipps={status?.vipps} className="mt-7 max-md:hidden" />}
      <Vareliste liste={liste} kategori={kategori} valg={valg} sett={settValg} />
      <Fordeler vipps={status?.vipps} className="mt-10 md:hidden" />
      {!kategori && !valg.sok.trim() && <Bestilling />}
    </>
  );

  return (
    <div className="bg-[#1b1d1a] min-h-svh flex flex-col">
      <header className="sticky top-0 z-30 bg-black">
        <div className="bredde h-16 flex items-center justify-between gap-4 md:gap-8">
          <a href={rot} className="shrink-0"><img src={`${rot}bilder/logo.png`} alt="laviso.no, til forsiden" width="196" height="42" className="max-w-[150px] sm:max-w-none h-auto" /></a>
          <div className="hidden md:block grow max-w-[520px]"><Sokefelt id="sok" verdi={valg.sok} sett={settSok} /></div>
          <nav className="flex shrink-0 items-center gap-5 lg:gap-7 text-white" aria-label="Nettbutikk">
            <a href={ordre || paaVilkar ? shop : '#'} onClick={nullstill} className="hover:text-gronn">Nettbutikk</a>
            <a href={paaVilkar ? `${shop}#kurv` : '#kurv'} className="inline-flex items-center gap-4 min-h-11 hover:text-gronn" aria-label={`Handlekurv, ${antall} ${antall === 1 ? 'vare' : 'varer'}`}>
              <span className="relative"><ShoppingBag size={23} />{antall > 0 && <span className="absolute -right-2.5 -top-2 grid h-5 min-w-5 place-items-center rounded-full bg-gronn px-1 text-[13px] font-semibold leading-none text-black tabular-nums">{antall}</span>}</span>
              <span className="hidden lg:inline">Handlekurv</span>
            </a>
          </nav>
        </div>
      </header>
      {ute && <p className="bg-[#262924] text-white text-center px-5 py-2.5 text-[15px]">{status?.apen ? 'Testmodus. Ingen kjøp her er ekte.' : `${butikk.apning}${varer.some((v) => v.eksempel) ? ' Varer merket «Eksempel» kan ikke kjøpes.' : ''}`}</p>}
      <div className="relative grow">
        {forsiden && !kategori && <PrintStille />}
        <main className={`bredde relative ${forsiden || vare ? 'py-7 md:py-10' : 'py-10 md:py-16'}`}>{innhold}</main>
      </div>
      <footer className={`${strek} bg-black py-12 text-[15px] [&_h2]:text-base [&_h2]:font-semibold [&_h2]:leading-normal [&_h2]:tracking-normal [&_h2]:text-white [&_li>a]:inline-block [&_li>a]:py-1 [&_li>a]:underline-offset-4 hover:[&_li>a]:underline`}>
        <div className="bredde grid grid-cols-2 lg:grid-cols-[1fr_1fr_1.4fr] gap-x-8 gap-y-10">
          <nav aria-label="Varer"><h2>Varer</h2><ul className="mt-2">{kategorier.map((k) => <li key={k}><a href={`${paaVilkar || ordre ? shop : ''}#kategori/${encodeURIComponent(k)}`} onClick={nullstill}>{k}</a></li>)}</ul></nav>
          <nav aria-label="Hjelp"><h2>Hjelp</h2><ul className="mt-2">
            <li><a href={`${rot}#kontakt`}>Kontakt</a></li>
            <li><a href={`${vilkarside}#betaling`}>Betaling</a></li>
            <li><a href={`${vilkarside}#levering`}>Levering</a></li>
            <li><a href={`${vilkarside}#angrerett`}>Angrerett og retur</a></li>
            <li><a href={`${shop}#angre`}>Angre et kjøp</a></li>
            <li><a href={vilkarside}>Salgsvilkår</a></li>
            <li><a href={`${vilkarside}#personvern`}>Personvern</a></li>
          </ul></nav>
          <div className="max-lg:col-span-2"><h2>{butikk.selger}</h2><address className="mt-3 not-italic whitespace-pre-line">{selgerLinjer(butikk).slice(1).join('\n')}</address><p className="mt-3">{butikk.hobby}</p></div>
        </div>
        <div className="bredde mt-10"><a href={`${rot}admin/`} rel="nofollow" className="inline-flex items-center gap-1.5 py-1 hover:text-white"><Lock size={14} aria-hidden="true" /> Admin</a></div>
      </footer>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<Butikk />);
