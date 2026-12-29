import { useEffect, useRef, useState, type FormEvent } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Search } from 'lucide-react';
import { kr, type Bestilt, type Vare } from '../../delt/butikk';
import { geojson, hjorner, lesUtsnitt, MAKS_NAVN, malestokk } from '../../delt/kart';
import { Valg } from '../skilt/Valg';
import { FLIS, tegnKart } from './bilde';

/** Lite kart av utsnittet, til handlekurven */
export function Kartbilde({ v, b }: { v: Vare; b: Bestilt }) {
  const [src, setSrc] = useState('');
  useEffect(() => { const u = lesUtsnitt(b.utsnitt, v.utsnitt); if (typeof u !== 'string') tegnKart(u, 300).then((l) => setSrc(l.toDataURL('image/jpeg', 0.85))).catch(() => {}); }, [v, b]);
  return src ? <img src={src} alt="Kartutsnittet ditt" className="w-full rounded" /> : <span className="block w-full aspect-square rounded bg-[#282b26]" />;
}
export async function lagFiler(v: Vare, b: Bestilt) {
  const u = lesUtsnitt(b.utsnitt, v.utsnitt);
  if (typeof u === 'string') throw new Error(u);
  const bilde = (await tegnKart(u, 800)).toDataURL('image/jpeg', 0.82).split(',')[1];
  return { fil: btoa(String.fromCharCode(...new TextEncoder().encode(geojson(u)))), bilde };
}

const passer = (km: number) => (km <= 4 ? 'Passer til et nabolag, en bygd eller et hyttefelt.' : km <= 8 ? 'Passer til et tettsted eller en fjelltopp.' : km <= 15 ? 'Passer til en bymark eller et fjellområde.' : 'Passer til et større turområde. Små detaljer blir borte.');
interface Treff { navn: string; om: string; lat: number; lon: number }

async function sok(q: string, signal: AbortSignal): Promise<Treff[]> {
  const hent = (sti: string) => fetch(`https://ws.geonorge.no/${sti}`, { signal }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const s = encodeURIComponent(q);
  const [sted, adr] = await Promise.all([
    hent(`stedsnavn/v1/sted?sok=${s}*&fuzzy=true&utkoordsys=4258&treffPerSide=6&side=1`),
    /\d/.test(q) ? hent(`adresser/v1/sok?sok=${s}&treffPerSide=4&utkoordsys=4258`) : null,
  ]);
  if (signal.aborted) return [];
  if (!sted && !adr) throw new Error('Søket svarer ikke nå. Du kan flytte kartet selv.');
  const stor = (t: string) => t.toLowerCase().replace(/(^|[ -])\p{L}/gu, (x) => x.toUpperCase());
  return [
    ...(adr?.adresser ?? []).map((a: any) => ({ navn: a.adressetekst, om: stor(a.poststed ?? ''), lat: a.representasjonspunkt?.lat, lon: a.representasjonspunkt?.lon })),
    ...(sted?.navn ?? []).map((n: any) => ({ navn: n.stedsnavn?.[0]?.skrivemåte, om: [n.navneobjekttype, n.kommuner?.[0]?.kommunenavn].filter(Boolean).join(' i '), lat: n.representasjonspunkt?.nord, lon: n.representasjonspunkt?.øst })),
  ].filter((t) => t.navn && t.lat && t.lon);
}

export default function Kartvelger({ v, leggI }: { v: Vare; leggI: (b: Bestilt) => void }) {
  const [valg, setValg] = useState(v.valg[0]?.navn ?? '');
  const [km, setKm] = useState(v.utsnitt.includes(12) ? 12 : v.utsnitt[0]);
  const [midt, setMidt] = useState({ lat: 63.4115, lon: 10.262 });
  const [sted, setSted] = useState('');
  const [navn, setNavn] = useState('');
  const [feil, setFeil] = useState('');
  const [q, setQ] = useState('');
  const [treff, setTreff] = useState<Treff[] | null>(null);
  const [sokefeil, setSokefeil] = useState('');
  const [lagt, setLagt] = useState(false);
  const boks = useRef<HTMLDivElement>(null), kart = useRef<L.Map>(null), kmNa = useRef(km);
  const pris = v.valg.find((x) => x.navn === valg)?.ore ?? 0;

  const tilpass = (m: L.Map, lat: number, lon: number, k: number) => { const h = hjorner({ lat, lon, km: k }); m.fitBounds([[h.s, h.v], [h.n, h.o]], { padding: [18, 18], animate: false }); };

  useEffect(() => {
    // Rammen står midt i kartet. Kunden flytter kartet under den.
    const m = L.map(boks.current!, { zoomSnap: 0.25, minZoom: 4, maxZoom: 17, scrollWheelZoom: 'center', touchZoom: 'center', doubleClickZoom: 'center', maxBounds: [[56, -2], [82, 40]] });
    m.attributionControl.setPrefix(false);
    L.tileLayer(FLIS, { maxZoom: 18, attribution: '© <a href="https://www.kartverket.no" target="_blank" rel="noopener">Kartverket</a>' }).addTo(m);
    const verden: L.LatLngTuple[] = [[40, -60], [85, -60], [85, 90], [40, 90]];
    const skygge = L.polygon([], { stroke: false, fillColor: '#10120f', fillOpacity: 0.5, interactive: false }).addTo(m);
    const ramme = L.rectangle([[0, 0], [1, 1]], { color: '#10120f', weight: 5, fill: false, interactive: false }).addTo(m);
    const tegn = () => { const c = m.getCenter(), h = hjorner({ lat: c.lat, lon: c.lng, km: kmNa.current }); const hull: L.LatLngTuple[] = [[h.s, h.v], [h.n, h.v], [h.n, h.o], [h.s, h.o]]; skygge.setLatLngs([verden, hull]); ramme.setBounds([[h.s, h.v], [h.n, h.o]]); };
    m.on('move zoom', tegn);
    m.on('moveend', () => { const c = m.getCenter(); setMidt((f) => (Math.abs(f.lat - c.lat) < 1e-5 && Math.abs(f.lon - c.lng) < 1e-5 ? f : { lat: c.lat, lon: c.lng })); });
    m.on('click', (e) => m.panTo(e.latlng));
    tilpass(m, midt.lat, midt.lon, kmNa.current); tegn();
    kart.current = m;
    return () => { m.remove(); kart.current = null; };
  }, []);

  useEffect(() => { kmNa.current = km; if (kart.current) { const c = kart.current.getCenter(); tilpass(kart.current, c.lat, c.lng, km); kart.current.fire('move'); } setLagt(false); }, [km]);

  // Kommunen viser kunden hvor utsnittet er, og stopper utsnitt utenfor Norge
  useEffect(() => {
    const a = new AbortController(); setLagt(false);
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`https://ws.geonorge.no/kommuneinfo/v1/punkt?nord=${midt.lat.toFixed(5)}&ost=${midt.lon.toFixed(5)}&koordsys=4258`, { signal: a.signal });
        if (r.status === 404) { setSted(''); setFeil('Midten av utsnittet må ligge i Norge.'); return; }
        const d = r.ok ? await r.json() : null;
        setSted(d?.kommunenavn ? `${String(d.kommunenavn).split(' - ')[0]} kommune` : ''); setFeil('');
      } catch { if (!a.signal.aborted) { setSted(''); setFeil(''); } }
    }, 450);
    return () => { clearTimeout(t); a.abort(); };
  }, [midt]);

  useEffect(() => {
    if (q.trim().length < 2) { setTreff(null); setSokefeil(''); return; }
    const a = new AbortController();
    const t = setTimeout(() => sok(q.trim(), a.signal).then((r) => { if (!a.signal.aborted) { setTreff(r); setSokefeil(''); } }).catch((e) => { if (!a.signal.aborted) setSokefeil(e.message); }), 300);
    return () => { clearTimeout(t); a.abort(); };
  }, [q]);

  const ga = (t: Treff) => { if (kart.current) tilpass(kart.current, t.lat, t.lon, km); setQ(''); setTreff(null); };
  const send = (e: FormEvent) => {
    e.preventDefault();
    const u = lesUtsnitt({ ...midt, km, navn, sted }, v.utsnitt);
    if (typeof u === 'string') return setFeil(u);
    leggI({ id: v.id, valg, antall: 1, utsnitt: u }); setLagt(true);
  };

  return (
    <div className="mt-6 grid lg:grid-cols-[1.35fr_1fr] gap-x-16 gap-y-6 items-start">
      <div className="lg:sticky lg:top-24">
        <div className="relative z-10">
          <label className="block font-semibold text-white" htmlFor="kartsok">Søk etter sted eller adresse</label>
          <div className="relative mt-2">
            <Search size={19} className="absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input id="kartsok" type="search" value={q} autoComplete="off" onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (treff?.[0]) ga(treff[0]); } if (e.key === 'Escape') setQ(''); }} className="w-full rounded-md border border-[#777b73] bg-[#262924] pl-11 pr-4 min-h-12 text-white" />
          </div>
          {treff && (
            <ul className="absolute inset-x-0 top-full mt-1 rounded-md border border-[#777b73] bg-[#262924] overflow-hidden shadow-xl">
              {treff.length === 0 && <li className="px-4 py-3">Ingen treff. Prøv et annet navn, eller flytt kartet selv.</li>}
              {treff.map((t, i) => <li key={i}><button type="button" onClick={() => ga(t)} className="block w-full text-left px-4 py-2.5 cursor-pointer hover:bg-[#33372f] focus-visible:bg-[#33372f]"><span className="text-white">{t.navn}</span> <span className="text-[15px]">{t.om}</span></button></li>)}
            </ul>
          )}
          {sokefeil && <p className="mt-2 text-[#ff8a7d]">{sokefeil}</p>}
        </div>
        <div ref={boks} role="application" aria-label="Kart. Flytt kartet så området du vil ha ligger i rammen. Piltastene virker også." className="isolate mt-4 w-full aspect-square lg:max-h-[calc(100svh-290px)] rounded-md bg-[#282b26]" />
        <p className="mt-2.5 text-[15px]" aria-live="polite">Flytt kartet til området ditt ligger i rammen.{sted && <span className="text-white"> Nå: {sted}.</span>}</p>
        <p role="status" className={feil ? 'mt-1 text-[#ff8a7d]' : 'sr-only'}>{feil}</p>
      </div>
      <form onSubmit={send}>
        <h1 className="text-white text-[34px] md:text-[44px]">{v.tittel}</h1>
        <p className="mt-3 text-2xl text-white">{kr(pris)}</p>
        <Valg navn="km" tittel="Hvor stort område" valg={v.utsnitt.map((x) => [String(x), `${x} × ${x} km`])} verdi={String(km)} sett={(x) => setKm(Number(x))} />
        <p className="mt-2 text-[15px]">{passer(km)}</p>
        <Valg navn="str" tittel="Størrelse på modellen" valg={v.valg.map((x) => [x.navn, x.navn])} verdi={valg} sett={(x) => { setValg(x); setLagt(false); }} />
        <p className="mt-2 text-[15px]">Målestokken blir omtrent {malestokk(valg, km)}.</p>
        <label className="mt-7 block font-semibold text-white">Navn på kartet <span className="font-normal text-tekst">(valgfritt)</span>
          <input value={navn} maxLength={MAKS_NAVN} onChange={(e) => { setNavn(e.target.value); setLagt(false); }} placeholder="For eksempel Bymarka" className="mt-2 block w-full rounded-md border border-[#777b73] bg-[#262924] px-4 min-h-12 font-normal text-white" />
        </label>
        <div className="mt-8">
          {lagt ? <a href="#kurv" className="knapp fylt">Gå til handlekurven</a> : <button disabled={!!feil} className="knapp fylt disabled:opacity-50 disabled:cursor-default">Legg i handlekurven</button>}
          <p role="status" className="mt-3 min-h-7">{lagt && 'Lagt i handlekurven.'}</p>
        </div>
      </form>
    </div>
  );
}
