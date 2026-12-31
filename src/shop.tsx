import { lazy, Suspense, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowLeft, Minus, Plus, ShoppingBag, X } from 'lucide-react';
import '@fontsource-variable/hanken-grotesk';
import './index.css';
import vilkarFil from '../content/vilkar.json';
import { Bildevisning } from './Bildevisning';
import { bilde, butikk, kontakt, rot } from './innhold';
import { PrintStille } from './Printer';
import { BRUKT, egen, fraPris, kanKjopes, KATEGORIER, kapitler, kr, lagVare, maksAntall, portoFor, rabattFor, regnUt, stykkpris, selgerLinjer, type Bestilt, type Levering, type Vare } from '../delt/butikk';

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

type Status = { apen: boolean; test: boolean; solgt?: string[]; lager?: Record<string, number> };
/** Lagerstatus for det antallet kunden vil ha. Tomt lager stopper ikke bestillingen. */
const lagertekst = (paa: number, antall = 1) => (paa <= 0 ? 'Ikke på lager akkurat nå, men du kan bestille.' : antall > paa ? `${paa} på lager. Resten lages på bestilling.` : `${paa} på lager`);
const felt = 'w-full rounded-md border border-[#777b73] bg-[#262924] px-4 py-3 text-white';
const strek = 'border-t border-[#3a3d38]';
const Tekst = ({ html }: { html: string }) => <div className="brodtekst" dangerouslySetInnerHTML={{ __html: html }} />;
const Tilbake = ({ til = '#', children = 'Alle varer' }: { til?: string; children?: ReactNode }) => (
  <a href={til} className="inline-flex items-center gap-2 text-white hover:underline underline-offset-4"><ArrowLeft size={18} /> {children}</a>
);

function Varekort({ v }: { v: Vare }) {
  return (
    <li className="border-r border-b border-[#3a3d38]">
      <a href={`#vare/${v.id}`} className="group flex h-full flex-col p-3 sm:p-5 transition-colors hover:bg-[#232620] focus-visible:-outline-offset-2">
        <div className="relative aspect-[4/3] overflow-hidden rounded-md bg-[#282b26]">
          {v.bilder[0] && <img src={bilde(v.bilder[0])} alt="" className="size-full object-cover" />}
          {(v.utsolgt || v.eksempel) && <span className="absolute left-2 top-2 rounded-full bg-black px-3 py-1 text-sm text-white">{v.utsolgt ? (v.brukt ? 'Solgt' : 'Utsolgt') : 'Eksempel'}</span>}
        </div>
        <h2 className="mt-3 sm:mt-4 text-base sm:text-lg font-semibold leading-snug tracking-normal text-white group-hover:underline underline-offset-4">{v.tittel}</h2>
        <p className="mt-1 hidden sm:block text-[15px] leading-snug">{v.kort}</p>
        <p className="mt-auto pt-2 sm:pt-3 text-white sm:text-lg">{fraPris(v) ? <>{(v.valg.length > 1 || v.modell) && 'Fra '}{kr(fraPris(v))}</> : 'Pris etter avtale'}</p>
        {v.lager !== null && kanKjopes(v) && <p className="text-[15px]">{v.lager > 0 ? `${v.lager} på lager` : 'Kan bestilles'}</p>}
      </a>
    </li>
  );
}

/** Varene i ruter med tynne linjer mellom. Ytterste linje til høyre klippes bort. */
const Rutenett = ({ varer }: { varer: Vare[] }) => (
  <div className="mt-8 overflow-hidden border-t border-[#3a3d38] max-sm:-mx-5">
    <ul className="-mr-px grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4">{varer.map((v) => <Varekort key={v.id} v={v} />)}</ul>
  </div>
);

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

function Fakta({ v }: { v: Vare }) {
  return (
    <ul className="mt-4">
        {v.brukt && <li className={`py-2.5 ${strek}`}>Finnes i ett eksemplar. Selges uten garanti. Reklamasjonsretten din etter loven gjelder.</li>}
        <li className={`py-2.5 ${strek}`}>{[v.leveringstid || butikk.produksjon, !v.brukt && butikk.hobby].filter(Boolean).join(' ')}</li>
        {!v.brukt && butikk.materiale && <li className={`py-2.5 ${strek}`}>{butikk.materiale}{butikk.materiale_lenke && <> <a href={butikk.materiale_lenke} target="_blank" rel="noopener" className="text-white underline underline-offset-4">{butikk.materiale_lenketekst || 'Les mer'}</a></>}</li>}
        <li className={`py-2.5 ${strek}`}>Sending i posten {(v.valg.length > 1 || v.modell || !fraPris(v)) && 'fra '}{kr(portoFor(v, butikk).ore)}, eller {String(butikk.henting_navn).toLowerCase().replace('byåsen', 'Byåsen')} gratis</li>
        <li className={`py-2.5 ${strek}`}>{v.tilpasses ? 'Lages spesielt til deg, og har derfor ikke vanlig angrerett' : '14 dagers angrerett'}</li>
      {v.garanti && <li className={`py-2.5 ${strek} text-white`}>{v.garanti}</li>}
      </ul>
  );
}

function Vareside({ v, leggI, kurv }: { v: Vare & { html: string }; leggI: (b: Bestilt) => void; kurv: Bestilt[] }) {
  const [vist, setVist] = useState(0);
  const [stort, setStort] = useState(false);
  const [valg, setValg] = useState(v.valg[0]?.navn ?? '');
  const [antall, setAntall] = useState(1);
  const [lagt, setLagt] = useState(false);
  // Animasjonen kommer først, men ikke hos dem som har bedt om mindre bevegelse
  const bilder = v.animasjon && !matchMedia('(prefers-reduced-motion: reduce)').matches ? [v.animasjon, ...v.bilder] : v.bilder;
  const pris = v.valg.find((x) => x.navn === valg)?.ore ?? v.ore;
  const send = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const notat = String(new FormData(e.currentTarget).get('notat') ?? '').trim();
    leggI({ id: v.id, antall, ...(valg && { valg }), ...(notat && { notat }) });
    setLagt(true);
  };
  return (
    <>
      <Tilbake />
      {egen(v) ? (
        <Suspense fallback={<p className="mt-10 min-h-[60vh]">Åpner {v.kart ? 'kartet' : v.modell ? 'opplastingen' : 'skiltbyggeren'} …</p>}>
          {v.modell ? <Modellbygger v={v} leggI={leggI} kurv={kurv} /> : v.kart ? <Kartvelger v={v} leggI={leggI} /> : v.fare ? <Farebygger v={v} leggI={leggI} /> : <Skiltbygger v={v} leggI={leggI} />}
          {v.bilder.length > 1 && (
            <section aria-label="Bilder av ferdige skilt" className="mt-10">
              <h2 className="text-white text-2xl">Ferdig printet</h2>
              <ul className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-3">
                {v.bilder.map((b, i) => <li key={b}><button type="button" onClick={() => { setVist(i); setStort(true); }} aria-label={`Vis bilde ${i + 1} større`} className="block w-full cursor-zoom-in overflow-hidden rounded-md"><img src={bilde(b)} alt="" loading="lazy" className="w-full aspect-[4/3] object-cover" /></button></li>)}
              </ul>
              <Bildevisning visning={stort ? { bilder: v.bilder.map(bilde), nr: vist, tittel: v.tittel } : null} sett={(n) => { setStort(!!n); if (n) setVist(n.nr); }} />
            </section>
          )}
          <div className="mt-10 grid lg:grid-cols-[1.35fr_1fr] gap-x-16 gap-y-6"><Tekst html={v.html} /><Fakta v={v} /></div>
        </Suspense>
      ) : <div className="mt-6 grid lg:grid-cols-[1.35fr_1fr] gap-x-16 gap-y-8 items-start">
        <div>
          {bilder[vist] && (
            <button type="button" onClick={() => setStort(true)} aria-label={`Vis bildet av ${v.tittel} større`} className="block w-full cursor-zoom-in">
              <img src={bilde(bilder[vist])} alt={v.tittel} className="w-full aspect-[4/3] object-contain rounded-md bg-[#282b26]" />
            </button>
          )}
          <Bildevisning visning={stort ? { bilder: bilder.map(bilde), nr: vist, tittel: v.tittel } : null} sett={(n) => { setStort(!!n); if (n) setVist(n.nr); }} />
          {bilder.length > 1 && (
            <div className="mt-3 flex flex-wrap gap-3">
              {bilder.map((b, i) => (
                <button key={b} onClick={() => setVist(i)} aria-label={`Vis bilde ${i + 1}`} aria-pressed={i === vist} className={`w-24 aspect-[4/3] overflow-hidden rounded cursor-pointer border-2 ${i === vist ? 'border-white' : 'border-transparent'}`}>
                  <img src={bilde(b)} alt="" className="size-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
        <form onSubmit={send}>
          <h1 className="text-white text-[34px] md:text-[44px]">{v.tittel}</h1>
          <p className="mt-3 text-2xl text-white" aria-live="polite">{pris ? kr(stykkpris(v, pris, antall)) : 'Pris etter avtale'}{rabattFor(v, antall) > 0 && <span className="text-lg"> per stk., {rabattFor(v, antall)} % rabatt</span>}</p>
          {pris > 0 && v.rabatt.length > 0 && (
            <ul className="mt-3 text-white" aria-label="Mengderabatt">
              {v.rabatt.map((r, i) => <li key={r.fra} className={rabattFor(v, antall) === r.prosent ? 'font-semibold' : ''}>{v.rabatt[i + 1] ? `${r.fra}–${v.rabatt[i + 1].fra - 1} stk.` : `${r.fra} stk. eller flere`}: {r.prosent} % rabatt, {kr(stykkpris(v, pris, r.fra))} per stk.</li>)}
            </ul>
          )}
          <div className="mt-5"><Tekst html={v.html} /></div>
          {v.valg.length > 0 && (
            <fieldset className="mt-6">
              <legend className="font-semibold text-white">{v.valgNavn}</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {v.valg.map((x) => (
                  <label key={x.navn} className={`rounded-md border px-4 py-2.5 cursor-pointer has-focus-visible:outline-2 outline-offset-2 outline-white ${x.navn === valg ? 'bg-white text-black border-white' : 'border-[#777b73] text-white'}`}>
                    <input type="radio" name="valg" className="sr-only" checked={x.navn === valg} onChange={() => { setValg(x.navn); setLagt(false); }} />{x.navn}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          {v.sporsmal && (
            <label className="mt-6 block font-semibold text-white">{v.sporsmal}
              <textarea name="notat" required maxLength={500} rows={3} onChange={() => setLagt(false)} className={`${felt} mt-2 font-normal`} />
            </label>
          )}
          {v.lager !== null && kanKjopes(v) && <p className="mt-6 text-white" aria-live="polite">{lagertekst(v.lager, antall)}</p>}
          {kanKjopes(v) ? (
            <div className="mt-5 flex flex-wrap items-center gap-4">
              <Antall verdi={antall} sett={(n) => { setAntall(n); setLagt(false); }} navn={v.tittel} maks={maksAntall(v)} />
              {antall > 1 && pris > 0 && <span className="text-lg text-white" aria-live="polite">{kr(stykkpris(v, pris, antall) * antall)}</span>}
              {lagt
                ? <a href="#kurv" className="knapp fylt">Gå til handlekurven</a>
                : <button className="knapp fylt">Legg i handlekurven</button>}
            </div>
          ) : !pris && !v.utsolgt ? (
            <a href={`mailto:${kontakt.epost}?subject=${encodeURIComponent(v.tittel)}`} className="knapp mt-7 fylt">Spør om pris</a>
          ) : <p className="mt-7 font-semibold text-white">{v.utsolgt ? (v.brukt ? 'Solgt' : 'Utsolgt') : 'Kan ikke kjøpes nå'}</p>}
          <p role="status" className="mt-3 min-h-7">{lagt && 'Lagt i handlekurven.'}</p>
          <Fakta v={v} />
        </form>
      </div>}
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
  if (!kurv.length) return <><h1 className="stor">Handlekurven er tom</h1><a href="#" className="knapp mt-7 fylt">Se varene</a></>;
  const u = regnUt(kurv, levering, varer, butikk);
  const { frakt: post, fraktnavn } = regnUt(kurv, 'post', varer, butikk);
  const betal = async () => {
    if (sender) return;
    if (!godtatt) return setFeil('Kryss av for salgsvilkårene først.');
    setFeil(''); setSender(true);
    try {
      // Skilt lagres med 3MF-fil og bilde før betalingen starter
      const linjer: Bestilt[] = [];
      for (const b of kurv) {
        const v = varer.find((x) => x.id === b.id)!;
        if (!egen(v)) { linjer.push(b); continue; }
        if (v.modell) { linjer.push({ id: b.id, antall: 1, skiltId: await (await import('./modell/Modellbygger')).sendModell(b, api) }); continue; }
        const filer = await (v.kart ? await import('./kart/Kartvelger') : v.fare ? await import('./skilt/Farebygger') : await import('./skilt/Skiltbygger')).lagFiler(v, b);
        linjer.push({ id: b.id, valg: b.valg, antall: b.antall, skiltId: (await api('skilt', { id: b.id, valg: b.valg, skilt: b.skilt, utsnitt: b.utsnitt, ...filer })).id });
      }
      location.href = (await api('ordre', { linjer, levering, godtatt, sum: u.sum })).url;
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
                {egen(v) ? <Suspense fallback={<span />}>{v.modell ? <Modellbilde v={v} b={b} /> : v.kart ? <Kartbilde v={v} b={b} /> : v.fare ? <Farebilde v={v} b={b} /> : <Skiltbilde v={v} b={b} />}</Suspense> : <img src={bilde(v.bilder[0])} alt="" className="w-full aspect-[4/3] object-cover rounded bg-[#282b26]" />}
                <div>
                  <div className="flex items-start justify-between gap-3 text-white">
                    <a href={`#vare/${v.id}`} className="font-semibold text-lg leading-snug hover:underline underline-offset-4">{v.tittel}</a>
                    <span className="shrink-0">{l.feil.length ? '' : kr(l.varesum)}</span>
                  </div>
                  {b.valg && <p>{b.valg}</p>}
                  {!!l.linjer[0]?.rabatt && <p>{kr(l.linjer[0].ore)} per stk., {l.linjer[0].rabatt} % mengderabatt</p>}
                  {egen(v) && l.linjer[0] && <p className="break-words">{l.linjer[0].notat}</p>}
                  {b.notat && <p className="break-words">{b.notat}</p>}
                  {v.lager !== null && status?.lager?.[v.id] !== undefined && <p className="text-[15px]">{lagertekst(status.lager[v.id], b.antall)}</p>}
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
            {([['post', 'Sending i posten', post, `${fraktnavn}, ${fraktnavn.endsWith('liten') ? 'til postkassen' : 'til hentestedet ditt'}. Adressen henter vi fra Vipps.`], ['henting', butikk.henting_navn, 0, butikk.henting_tekst]] as const).map(([id, navn, pris, om]) => (
              <label key={id} className="mt-3 flex gap-3 cursor-pointer">
                <input type="radio" name="levering" checked={levering === id} onChange={() => sett(kurv, id)} className="mt-1 size-5 shrink-0 accent-gronn" />
                <span className="grow"><span className="flex justify-between gap-3 text-white"><span>{navn}</span><span>{pris ? kr(pris) : 'Gratis'}</span></span><span className="block text-[15px] leading-snug">{om}</span></span>
              </label>
            ))}
          </fieldset>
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
            {status?.apen ? (sender ? <p role="status" className="py-3 text-white">Åpner Vipps …</p> : <VippsKnapp klikk={betal} />)
              : <button disabled className="knapp w-full bg-[#333630] text-[#b4b8b0] cursor-default!">{status === undefined ? 'Et øyeblikk …' : 'Betaling er ikke åpnet ennå'}</button>}
            {status && !status.apen && <p className="mt-3">{butikk.apning}</p>}
          </div>
          <p role="alert" className="mt-3 text-[#ff8a7d] empty:hidden">{feil}</p>
          <p className="mt-3 text-[15px]">Du forplikter deg til å betale når du godkjenner i Vipps. Beløpet trekkes først når varen er sendt eller hentet.</p>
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
  const [tittel, om] = overskrifter[o.status] ?? ['Ordre', ''];
  return (
    <div className="max-w-[640px]">
      <h1 className="stor" role="status">{tittel}</h1>
      <p className="mt-4 text-lg">{om}</p>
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
  const ordre = new URLSearchParams(location.search).get('ordre');
  useEffect(() => {
    const endret = () => { const ny = location.hash.slice(1); setHash(ny); if (!paaVilkar && !ny.startsWith('kategori/')) window.scrollTo(0, 0); };
    const annenFane = (e: StorageEvent) => { if (e.key === 'laviso-kurv') setKurv(lager.les()); };
    addEventListener('hashchange', endret);
    addEventListener('storage', annenFane);
    api('butikk').then((s) => setStatus(typeof s.apen === 'boolean' ? s : null)).catch(() => setStatus(null));
    return () => { removeEventListener('hashchange', endret); removeEventListener('storage', annenFane); };
  }, []);
  const ute = status !== undefined && (!status?.apen || status.test);
  useEffect(() => {
    if (!ute) return;
    const m = Object.assign(document.createElement('meta'), { name: 'robots', content: 'noindex' });
    document.head.append(m);
    return () => m.remove();
  }, [ute]);
  const sett = (k: Bestilt[], l: Levering = levering) => { lager.skriv({ kurv: k, levering: l }); setKurv({ kurv: k, levering: l }); };
  const leggI = (b: Bestilt) => {
    const i = kurv.findIndex((x) => x.id === b.id && x.valg === b.valg && x.notat === b.notat && JSON.stringify([x.skilt, x.utsnitt, x.modell, x.filId]) === JSON.stringify([b.skilt, b.utsnitt, b.modell, b.filId]));
    sett(i < 0 ? [...kurv, b] : kurv.map((x, j) => (j === i ? { ...x, antall: Math.min(maksAntall(varer.find((v) => v.id === b.id)!), x.antall + b.antall) } : x)));
  };
  const antall = kurv.reduce((s, b) => s + b.antall, 0);
  const liste = varer.map((v) => (({ ...v, utsolgt: v.utsolgt || !!status?.solgt?.includes(v.id), lager: v.lager === null ? null : status?.lager?.[v.id] ?? null })));
  const vare = hash.startsWith('vare/') ? liste.find((v) => v.id === decodeURIComponent(hash.slice(5))) : undefined;

  const kategori = hash.startsWith('kategori/') ? kategorier.find((k) => encodeURIComponent(k) === hash.slice(9) || k === hash.slice(9)) : undefined;
  const utvalg = liste.filter((v) => !kategori || v.kategorier.includes(kategori));

  const forsiden = !paaVilkar && !vare && !['kurv', 'angre'].includes(hash) && !(ordre && !hash);
  let innhold: ReactNode;
  if (paaVilkar) innhold = <Vilkar />;
  else if (hash === 'kurv') innhold = <Kurv {...{ kurv, levering, sett, status }} />;
  else if (hash === 'angre') innhold = <Angre status={status} />;
  else if (vare) innhold = <Vareside key={vare.id} v={vare} leggI={leggI} kurv={kurv} />;
  else if (ordre && !hash) innhold = <Ordrestatus id={ordre} tomKurv={() => sett([])} />;
  else innhold = (
    <>
      <h1 className="stor">{butikk.overskrift}</h1>
      <p className="mt-4 text-lg max-w-[34em]">{butikk.ingress}</p>
      <p className="mt-3 max-w-[38em] text-[15px]">{[butikk.produksjon, butikk.hobby].filter(Boolean).join(' ')}</p>
      {kategorier.length > 1 && (
        <nav aria-label="Kategorier" className="mt-8 -mx-5 px-5 md:mx-0 md:px-0 flex md:flex-wrap gap-2 overflow-x-auto [scrollbar-width:none]">
          {[undefined, ...kategorier].map((k) => (
            <a key={k ?? 'alle'} href={k ? `#kategori/${encodeURIComponent(k)}` : '#'} aria-current={k === kategori ? 'true' : undefined}
              className={`shrink-0 rounded-full border px-4 py-2 ${k === kategori ? 'bg-white border-white text-black' : 'border-[#777b73] text-white hover:border-white'}`}>{k ?? 'Alle varer'}</a>
          ))}
        </nav>
      )}
      <Rutenett varer={utvalg.filter((v) => kategori || !v.brukt)} />
      {!kategori && utvalg.some((v) => v.brukt) && (
        <section className="mt-14 md:mt-20">
          <h2 className="text-white text-[28px] md:text-[36px]">{BRUKT}</h2>
          <p className="mt-3 max-w-[34em]">Brukte varer selges uten garanti.</p>
          <Rutenett varer={utvalg.filter((v) => v.brukt)} />
        </section>
      )}
    </>
  );

  return (
    <div className="bg-[#1b1d1a] min-h-svh flex flex-col">
      <header className="sticky top-0 z-30 bg-black">
        <div className="bredde h-16 flex items-center justify-between gap-4">
          <a href={rot}><img src={`${rot}bilder/logo.png`} alt="laviso.no, til forsiden" width="196" height="42" className="max-w-[150px] sm:max-w-none h-auto" /></a>
          <nav className="flex items-center gap-5 sm:gap-7 text-white" aria-label="Nettbutikk">
            <a href={ordre || paaVilkar ? shop : '#'} className="hover:text-gronn">Nettbutikk</a>
            <a href={paaVilkar ? `${shop}#kurv` : '#kurv'} className="inline-flex items-center gap-2 min-h-11 hover:text-gronn" aria-label={`Handlekurv, ${antall} varer`}><ShoppingBag size={20} /><span className="hidden sm:inline">Handlekurv</span><span className="tabular-nums">{antall}</span></a>
          </nav>
        </div>
      </header>
      {ute && <p className="bg-[#262924] text-white text-center px-5 py-2.5 text-[15px]">{status?.apen ? 'Testmodus. Ingen kjøp her er ekte.' : `${butikk.apning}${varer.some((v) => v.eksempel) ? ' Varer merket «Eksempel» kan ikke kjøpes.' : ''}`}</p>}
      <div className="relative grow">
        {forsiden && <PrintStille />}
        <main className="bredde relative py-10 md:py-16">{innhold}</main>
      </div>
      <footer className={`${strek} py-10 text-[15px]`}>
        <div className="bredde flex flex-wrap justify-between gap-x-10 gap-y-5">
          <address className="not-italic whitespace-pre-line">{selgerLinjer(butikk).join('\n')}</address>
          <nav className="flex flex-wrap gap-x-6 gap-y-2 text-white underline underline-offset-4" aria-label="Vilkår"><a href={vilkarside}>Salgsvilkår, angrerett og personvern</a><a href={`${shop}#angre`}>Angre et kjøp</a></nav>
        </div>
      </footer>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<Butikk />);
