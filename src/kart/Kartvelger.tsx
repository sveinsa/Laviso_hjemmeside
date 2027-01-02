import { useEffect, useRef, useState, type FormEvent, type PointerEvent as Peker } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { RotateCcw, RotateCw, Search } from 'lucide-react';
import { MAKS_HUS, MAKS_TETT } from './sti';
import { finnValg, kr, portoFor, prisdeler, regnUt, type Bestilt, type Vare } from '../../delt/butikk';
import { brikkevalg, dekker, dreietekst, FASONGER, flatemaal, geojson, gyldigKart, halv, hjorner, hoydeFor, kartring, KARTSTILER, kartmaal, lengde, lesUtsnitt, MAKS_NAVN, MAKS_UNDER, malestokk, MIN_KART, PLASSER, PLATE, plater, rundKm, TEKSTSTR, type Fasong, type Flate, type Plass, type Stil, type Tekststr } from '../../delt/kart';
import { lesMaal } from '../../delt/skilt';
import { butikk } from '../innhold';
import { Prisboks } from '../Prisboks';
import { Valg } from '../skilt/Valg';
import { Vis3D } from '../vis3d';
import { FLIS, tegnKart } from './bilde';
import { MINSTE_BYGG } from './by';
import { MINSTE_BOKSTAV, tittelfelt } from './tittel';
import { fargenavn, hentTerreng, PALETT, rammebredde, tegnRamme, terrengDeler, type Ramme, type Terreng } from './terreng';

/** Lite kart av utsnittet, til handlekurven */
export function Kartbilde({ v, b }: { v: Vare; b: Bestilt }) {
  const [src, setSrc] = useState('');
  useEffect(() => { const u = lesUtsnitt(b.utsnitt, v.utsnitt, v.karttype, lesMaal(b.valg ?? ''), v.puslespill); if (typeof u !== 'string') tegnKart(u, 300).then((l) => setSrc(l.toDataURL('image/jpeg', 0.85))).catch(() => {}); }, [v, b]);
  return src ? <img src={src} alt="Kartutsnittet ditt" className="w-full rounded" /> : <span className="block w-full aspect-square rounded bg-[#282b26]" />;
}
export async function lagFiler(v: Vare, b: Bestilt) {
  const u = lesUtsnitt(b.utsnitt, v.utsnitt, v.karttype, lesMaal(b.valg ?? ''), v.puslespill);
  if (typeof u === 'string') throw new Error(u);
  // Ett bilde med modellen til venstre og kartet til høyre. Svarer ikke høydedataene, blir det bare kartet.
  const kart = await tegnKart(u, 800); let bilde = kart;
  try {
    const t = await hentTerreng(u, new AbortController().signal), l = document.createElement('canvas'); l.width = l.height = 800;
    const vis = new Vis3D(l, true); vis.sett(terrengDeler(t, u.navn, u).deler, 1.9);
    bilde = document.createElement('canvas'); bilde.width = 1620; bilde.height = 800; const c = bilde.getContext('2d')!;
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, 1620, 800); c.fillStyle = '#cbc8c0'; c.fillRect(0, 0, 800, 800); c.drawImage(l, 0, 0); c.drawImage(kart, 820 + (800 - kart.width) / 2, (800 - kart.height) / 2); vis.slutt();
  } catch { bilde = kart; }
  return { fil: btoa(String.fromCharCode(...new TextEncoder().encode(geojson(u, u.brikker ? tittelfelt(u.b * 10, u.navn, u) ?? undefined : undefined)))), bilde: bilde.toDataURL('image/jpeg', 0.8).split(',')[1] };
}

const passer = (km: number) => (km <= 0.7 ? 'Noen få kvartaler, med tydelige bygg.' : km <= 1.2 ? 'Passer til et sentrum eller en bydel.' : km < 3 ? 'Passer til en hel by eller tettsted. De minste husene blir borte.' : km <= 4 ? 'Passer til et nabolag, en bygd eller et hyttefelt.' : km <= 8 ? 'Passer til et tettsted eller en fjelltopp.' : km <= 15 ? 'Passer til en bymark eller et fjellområde.' : 'Passer til et større turområde. Små detaljer blir borte.');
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

/** Musepekeren følger retningen på kanten, også når rammen er dreid */
const pil = (x: number, y: number, rot: number) => ['ew-resize', 'nwse-resize', 'ns-resize', 'nesw-resize'][Math.round((((Math.atan2(y, x) * 180) / Math.PI + rot + 720) % 180) / 45) % 4];

export default function Kartvelger({ v, leggI }: { v: Vare; leggI: (b: Bestilt) => void }) {
  const faste = v.valg.map((x) => lesMaal(x.navn)).filter((x) => x !== null);
  const [fasong, setFasong] = useState<Fasong>('firkant');
  const [mal, setMal] = useState(faste[0] ?? { b: 20, h: 20 }); // det kunden har skrevet, også når det ikke er gyldig ennå
  const [egne, setEgne] = useState(false);
  const riktig = gyldigKart({ b: mal.b, h: hoydeFor(fasong, mal.b, mal.h) }, v.maksMaal || PLATE), sisteMal = useRef(mal); if (riktig) sisteMal.current = mal;
  const [nord, setNord] = useState(true), [skala, setSkala] = useState(true), [rot, setRot] = useState(0);
  const [relieff, setRelieff] = useState(false), pusle = v.puslespill, [onsket, setOnsket] = useState(5), mulige = brikkevalg(sisteMal.current), brikker = pusle ? (mulige.includes(onsket) ? onsket : mulige.at(-1)) : undefined;
  const [innen, over] = [PLATE, PLATE + 1].map((x) => finnValg(v, kartmaal(x, x))?.ore), hopp = innen && over ? [innen, over] : null;
  const [under, setUnder] = useState(''), [plass, setPlass] = useState<Plass>('s'), [tekst, setTekst] = useState<Tekststr>('vanlig');
  const f: Flate & Ramme = { b: sisteMal.current.b, h: hoydeFor(fasong, sisteMal.current.b, sisteMal.current.h), fasong, nord, skala, rot, brikker, relieff, ...(pusle && { under, plass, tekst }) }, valg = kartmaal(f.b, f.h), antPlater = plater(f), form = f.b / f.h;
  const [km, setKm] = useState([12, 1].find((x) => v.utsnitt.includes(x)) ?? v.utsnitt[0]);
  const by = v.karttype === 'by', stiler = KARTSTILER[v.karttype];
  const [midt, setMidt] = useState(by ? { lat: 63.4298, lon: 10.3947 } : { lat: 63.4115, lon: 10.262 });
  const [sted, setSted] = useState('');
  const [navn, setNavn] = useState('');
  const [stil, setStil] = useState<Stil>(stiler[0][0]);
  const felt = pusle ? tittelfelt(f.b * 10, navn, f) : null;
  const [bygg, setBygg] = useState(true);
  const [antall, setAntall] = useState<{ med: number; alle: number; tak?: boolean }>();
  const [terreng, setTerreng] = useState<Terreng>();
  const [lager, setLager] = useState<'venter' | 'klar' | 'feil'>('venter');
  const vis = useRef<Vis3D>(null), lerret3d = useRef<HTMLCanvasElement>(null), rammeboks = useRef<HTMLDivElement>(null), rammelerret = useRef<HTMLCanvasElement>(null);
  const [feil, setFeil] = useState('');
  const [q, setQ] = useState('');
  const [treff, setTreff] = useState<Treff[] | null>(null);
  const [sokefeil, setSokefeil] = useState('');
  const [lagt, setLagt] = useState(false);
  const sisteRot = useRef(0), snu = (g: number) => setRot(((g + 540) % 360) - 180 || 0);
  const boks = useRef<HTMLDivElement>(null), kart = useRef<L.Map>(null), na = useRef({ ...f, km }); na.current = { ...f, km };

  // Mens kunden drar i rammen står kartet stille, og midten av rammen ligger her
  const dra = useRef<{ lat: number; lng: number } | null>(null), [drar, setDrar] = useState(false), slipp = useRef<() => void>(undefined);
  const kanter = [[0, -1], [1, 0], [0, 1], [-1, 0]], hjorne = [[-1, -1], [1, -1], [1, 1], [-1, 1]], fri = fasong === 'firkant' && v.maksMaal > 0;
  const punkter = fasong !== 'firkant' ? kanter : fri ? [...hjorne, ...kanter] : hjorne;
  /** Kunden drar i et punkt på rammen. Motsatt side står i ro. Hjørnene beholder formen, kantene endrer den. Lengste side på modellen er den samme hele tiden. */
  const ta = (e: Peker<HTMLSpanElement>, sx: number, sy: number) => {
    const m = kart.current; if (!m || e.button || dra.current) return;
    e.preventDefault();
    const el = e.currentTarget, id = e.pointerId, start = na.current, storst = Math.max(start.b, start.h), c0 = m.getCenter(), v0 = ((start.rot ?? 0) * Math.PI) / 180, cs = Math.cos(v0), sn = Math.sin(v0);
    const ut = (x: number, y: number) => L.point(x * cs - y * sn, x * sn + y * cs), inn = (p: L.Point) => L.point(p.x * cs + p.y * sn, p.y * cs - p.x * sn);
    const perKm = () => { const h = hjorner({ lat: c0.lat, lon: c0.lng, km: 1, b: 1, h: 1 }); return m.latLngToContainerPoint([c0.lat, h.o]).x - m.latLngToContainerPoint([c0.lat, h.v]).x; };
    const mus = (x: number, y: number) => { const r = boks.current!.getBoundingClientRect(); return L.point(x - r.left, y - r.top); };
    const [hx, hy] = halv(start), k0 = (perKm() * start.km) / 2, fast = m.containerPointToLatLng(m.latLngToContainerPoint(c0).add(ut(-sx * hx * k0, -sy * hy * k0)));
    let sist = mus(e.clientX, e.clientY); const ytre = rammebredde(start) / 2, skjev = sist.subtract(m.latLngToContainerPoint(c0).add(ut(sx * (hx + ytre * 2) * k0, sy * (hy + ytre * 2) * k0))); // punktene sitter på ytterkanten av rammen
    const [minst, mest] = [Math.min(...v.utsnitt), Math.max(...v.utsnitt)], klem = (x: number) => rundKm(Math.min(mest, Math.max(minst, x)));
    const regn = () => {
      const a = m.latLngToContainerPoint(fast), p = inn(sist.subtract(skjev).subtract(a)), pk = perKm(), w0 = start.km * hx, h0 = start.km * hy, wy = w0 + start.km * ytre, hy0 = h0 + start.km * ytre; let { b, h } = start, km = start.km;
      if (sx && sy) km = klem((start.km * ((p.x * sx * wy + p.y * sy * hy0) / pk)) / (wy * wy + hy0 * hy0));
      else if (!fri) km = klem((start.km * (sx ? p.x * sx : p.y * sy)) / pk / (sx ? wy : hy0));
      else {
        const ny = Math.max(0.01, (sx ? p.x * sx : p.y * sy) / pk - ytre * na.current.km), holdt = sx ? h0 : w0, hel = (x: number) => Math.min(storst, Math.max(Math.min(MIN_KART, storst), Math.round(x)));
        // Siden som står i ro beholder lengden, så modellen går i hele centimeter på den andre
        const kort = ny > holdt ? hel((storst * holdt) / Math.min(ny, mest)) : hel((storst * ny) / holdt), lang = ny > holdt;
        km = klem(lang ? (holdt * storst) / kort : holdt); [b, h] = (sx ? lang : !lang) ? [storst, kort] : [kort, storst];
      }
      const [nx, nyy] = halv({ b, h }), c = m.containerPointToLatLng(a.add(ut((sx * nx * km * pk) / 2, (sy * nyy * km * pk) / 2)));
      dra.current = { lat: c.lat, lng: c.lng }; na.current = { ...na.current, b, h, km }; m.fire('move');
      setKm(km); if (b !== start.b || h !== start.h || fri) { setMal({ b, h }); setEgne(!faste.some((x) => x.b === b && x.h === h)); }
    };
    // Når pekeren når kanten av kartet, zoomer kartet ut så rammen kan bli større
    const ur = setInterval(() => { const s = m.getSize(), g = 14; if ((sist.x < g || sist.y < g || sist.x > s.x - g || sist.y > s.y - g) && na.current.km < mest && m.getZoom() > m.getMinZoom()) { m.setZoomAround(fast, m.getZoom() - 0.25, { animate: false }); regn(); } }, 110);
    const flytt = (x: PointerEvent) => { if (x.pointerId === id) { sist = mus(x.clientX, x.clientY); regn(); } };
    const ferdig = (x?: PointerEvent) => {
      if (x && x.pointerId !== id) return;
      clearInterval(ur); el.removeEventListener('pointermove', flytt); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) el.removeEventListener(t, ferdig); slipp.current = undefined;
      const c = dra.current; dra.current = null; setDrar(false); if (c && kart.current) { tilpass(m, c.lat, c.lng); m.fire('move'); }
    };
    dra.current = { lat: c0.lat, lng: c0.lng }; setDrar(true); slipp.current = ferdig;
    el.setPointerCapture(id); el.addEventListener('pointermove', flytt); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) el.addEventListener(t, ferdig);
  };
  // Plass til rammen rundt utsnittet
  const luft = () => Math.round((boks.current?.clientWidth ?? 400) * 0.14);
  const tilpass = (m: L.Map, lat: number, lon: number) => { const n = na.current, h = hjorner({ lat, lon, ...(n.rot && n.fasong === 'firkant' ? dekker(n) : n) }); m.fitBounds([[h.s, h.v], [h.n, h.o]], { padding: [luft(), luft()], animate: false }); };

  useEffect(() => {
    // Rammen står midt i kartet. Kunden flytter kartet under den.
    const m = L.map(boks.current!, { zoomSnap: 0.25, minZoom: 4, maxZoom: 18, scrollWheelZoom: 'center', touchZoom: 'center', doubleClickZoom: 'center', maxBounds: [[56, -2], [82, 40]] });
    m.attributionControl.setPrefix(false);
    L.tileLayer(FLIS, { maxZoom: 18, attribution: '© <a href="https://www.kartverket.no" target="_blank" rel="noopener">Kartverket</a>' }).addTo(m);
    const verden: L.LatLngTuple[] = [[40, -60], [85, -60], [85, 90], [40, 90]];
    const skygge = L.polygon([], { stroke: false, fillColor: '#10120f', fillOpacity: 0.5, interactive: false }).addTo(m);
    const tegn = () => { const c = dra.current ?? m.getCenter(), h = hjorner({ lat: c.lat, lon: c.lng, ...na.current }), [hx, hy] = halv(na.current), e = rammebredde(na.current); const hull = kartring({ ...na.current, lat: c.lat, lon: c.lng }).map(([o, n]) => [n, o] as L.LatLngTuple); skygge.setLatLngs([verden, hull]); const p = m.latLngToContainerPoint([h.n, h.v]), q = m.latLngToContainerPoint([h.s, h.o]), b = (q.x - p.x) * (1 + e / hx), d = (q.y - p.y) * (1 + e / hy), s = rammeboks.current; if (s) { s.style.width = `${b}px`; s.style.height = `${d}px`; s.style.left = `${(p.x + q.x - b) / 2}px`; s.style.top = `${(p.y + q.y - d) / 2}px`; s.style.transform = `rotate(${na.current.rot ?? 0}deg)`; } };
    m.on('move zoom', tegn);
    m.on('moveend', () => { if (dra.current) return; const c = m.getCenter(); setMidt((f) => (Math.abs(f.lat - c.lat) < 1e-5 && Math.abs(f.lon - c.lng) < 1e-5 ? f : { lat: c.lat, lon: c.lng })); });
    m.on('click', (e) => m.panTo(e.latlng));
    tilpass(m, midt.lat, midt.lon); tegn();
    kart.current = m;
    return () => { slipp.current?.(); m.remove(); kart.current = null; };
  }, []);

  useEffect(() => { if (kart.current && !dra.current) { const c = kart.current.getCenter(); tilpass(kart.current, c.lat, c.lng); kart.current.fire('move'); } setLagt(false); }, [km, valg, fasong, !rot]);
  useEffect(() => { kart.current?.fire('move'); setLagt(false); }, [rot]);

  useEffect(() => { document.fonts?.load('600 20px "Hanken Grotesk Variable"').finally(() => { const l = rammelerret.current; if (!l) return; const t = tegnRamme(1100, navn.trim(), { ...f, km, stil }); l.width = t.width; l.height = t.height; l.getContext('2d')!.drawImage(t, 0, 0); }); }, [navn, km, valg, fasong, nord, skala, rot, brikker, under, plass, tekst, stil]);

  // Forhåndsvisningen hentes når kartet har ligget stille litt
  useEffect(() => {
    try { vis.current = new Vis3D(lerret3d.current!, true); vis.current.styr(); } catch { setLager('feil'); }
    return () => { vis.current?.slutt(); vis.current = null; };
  }, []);
  useEffect(() => {
    if (!vis.current) return;
    const a = new AbortController(); setLager('venter');
    const t = setTimeout(() => hentTerreng({ ...midt, ...f, km, navn: '', sted: '', stil, bygg }, a.signal).then((x) => { if (!a.signal.aborted) { setTerreng(x); setLager('klar'); } }).catch(() => { if (!a.signal.aborted) setLager('feil'); }), rot && sisteRot.current !== rot ? 300 : 900); sisteRot.current = rot;
    return () => { clearTimeout(t); a.abort(); };
  }, [midt, km, stil, bygg, form, rot]);
  useEffect(() => { if (terreng && vis.current) { const l = lerret3d.current!; l.width = 1300; l.height = 1000; const m = terrengDeler(terreng, navn.trim(), f); vis.current.sett(m.deler, pusle ? 1.15 : 1.5); setAntall(m.alle === undefined ? undefined : { med: m.med!, alle: m.alle, tak: m.tak }); } }, [terreng, navn, valg, fasong, nord, skala, brikker, relieff, under, plass, tekst]);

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

  const ga = (t: Treff) => { if (kart.current) tilpass(kart.current, t.lat, t.lon); setQ(''); setTreff(null); };
  const send = (e: FormEvent) => {
    e.preventDefault();
    const u = lesUtsnitt({ ...midt, km, navn, sted, stil, bygg, fasong, nord, skala, rot, brikker, relieff, under, plass, tekst }, v.utsnitt, v.karttype, f, pusle);
    if (typeof u === 'string') return setFeil(u);
    leggI({ id: v.id, valg, antall: 1, utsnitt: u }); setLagt(true);
  };

  return (
    <div className="mt-6 grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-x-16 gap-y-6 items-start">
      <div className="min-w-0">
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
        <div className="relative mt-4 w-full aspect-square lg:max-h-[calc(100svh-250px)] overflow-hidden rounded-md">
          <div ref={boks} role="application" aria-label="Kart. Flytt kartet så området du vil ha ligger i rammen. Piltastene virker også." className="isolate size-full bg-[#282b26] max-sm:[&_.leaflet-control-zoom]:m-0!" />
          <div ref={rammeboks} aria-hidden="true" className="absolute pointer-events-none drop-shadow-[0_6px_14px_rgba(0,0,0,.5)]"><canvas ref={rammelerret} className="block size-full" />
            {drar && <span className="absolute left-1/2 top-1/2 whitespace-nowrap rounded-md bg-[#171816] px-3 py-1.5 font-semibold text-white" style={{ transform: `translate(-50%, -50%) rotate(${-rot}deg)` }}>{fasong === 'rund' ? lengde(km) : flatemaal(km, f)}</span>}
            {punkter.map(([x, y]) => <span key={`${x}${y}`} data-dra={`${x},${y}`} onPointerDown={(e) => ta(e, x, y)} className="group pointer-events-auto absolute grid size-11 -translate-1/2 touch-none select-none place-items-center" style={{ left: `${(x + 1) * 50}%`, top: `${(y + 1) * 50}%`, cursor: pil(x, y, rot) }}><span className={`block border-2 border-[#171816] bg-white shadow group-hover:bg-gronn ${x && y ? 'size-5 rounded-full' : x ? 'h-7 w-3 rounded-full' : 'h-3 w-7 rounded-full'}`} /></span>)}</div>
        </div>
        <p className="mt-2.5 text-[15px]" aria-live="polite">Flytt kartet til området ditt ligger i rammen. Dra i {fri ? 'hjørnene og kantene' : 'de hvite punktene'} på rammen for å endre størrelsen.{sted && <span className="text-white"> Nå: {sted}.</span>}</p>
        <p role="status" className={feil ? 'mt-1 text-[#ff8a7d]' : 'sr-only'}>{feil}</p>
        <div className="mt-4">
          <div className="flex items-baseline justify-between gap-4"><label htmlFor="kartrot" className="font-semibold text-white">Drei kartet</label><output htmlFor="kartrot" className="text-[15px]">{rot ? `${dreietekst(rot).replace('dreid ', '')}` : 'Nord er rett opp'}</output></div>
          <div className="mt-1 flex items-center gap-3">
            <button type="button" onClick={() => snu(rot - 15)} aria-label="Drei 15 grader mot klokka" className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-md border border-[#777b73] text-white hover:border-white"><RotateCcw size={19} /></button>
            <input id="kartrot" type="range" min={-180} max={180} step={1} value={rot} onChange={(e) => setRot(Number(e.target.value))} aria-valuetext={rot ? dreietekst(rot) : 'Nord er rett opp'} className="h-11 min-w-0 grow cursor-pointer accent-gronn" />
            <button type="button" onClick={() => snu(rot + 15)} aria-label="Drei 15 grader med klokka" className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-md border border-[#777b73] text-white hover:border-white"><RotateCw size={19} /></button>
          </div>
          {rot !== 0 && <button type="button" onClick={() => setRot(0)} className="min-h-11 cursor-pointer text-white underline underline-offset-4">Sett nord rett opp igjen</button>}
        </div>

        <h2 className="mt-8 text-white text-2xl">Slik kan det bli</h2>
        <div className="relative mt-3 w-full aspect-[13/10] rounded-md overflow-hidden bg-[linear-gradient(160deg,#dcd9d2,#b3b0a7)]">
          <canvas ref={lerret3d} tabIndex={0} role="img" aria-label="Enkel 3D-visning av kartmodellen. Dra for å snu den, eller bruk piltastene." className={`absolute inset-0 size-full transition-opacity ${lager === 'klar' ? '' : 'opacity-35'}`} />
          {lager !== 'klar' && <p className="absolute inset-0 grid place-items-center px-6 text-center font-semibold text-[#1b1d1a]">{lager === 'feil' ? 'Forhåndsvisningen er ikke tilgjengelig nå. Du kan bestille likevel.' : by ? 'Henter byen …' : 'Henter terrenget …'}</p>}
          {lager === 'klar' && <span className="absolute left-3 bottom-2.5 text-[14px] text-[#33362f] pointer-events-none">Dra for å snu modellen</span>}
        </div>
        <ul aria-label="Farger i modellen" className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[15px]">
          {[...Object.entries(PALETT[stil]).filter(([k]) => bygg || (k !== 'bygg' && k !== 'landemerke')).map(([k, f]) => [`${k === 'tettsted' && terreng?.hus ? 'Bygninger' : k === 'tettsted' && km <= MAKS_HUS ? 'Tettsted og bygninger' : fargenavn(stil, k)}${pusle && !relieff && k === (stil === 'vinter' ? 'veg' : stil === 'sykkel' ? 'skog' : 'tettsted') ? ' og høydekurver' : ''}`, f]), ...(pusle ? [] : [['Ramme', '#171816']])].map(([n, f]) => <li key={n} className="inline-flex items-center gap-2"><span className="size-3.5 rounded-full border border-[#777b73]" style={{ background: f }} />{n}</li>)}
        </ul>
        <div className="mt-4 rounded-md border border-[#4a4e46] bg-[#22251f] px-4 py-3"><p><strong className="text-white">Dette er en enkel forhåndsvisning.</strong> Før produksjon konstrueres {pusle ? 'puslespillet' : 'kartet'} i et mer avansert verktøy, så det ferdige {pusle ? 'puslespillet' : 'kartet'} vil se noe annerledes ut. Du får et forslag å godkjenne før det printes.</p></div>
        <p className="mt-2 text-[14px]">{by ? 'Bygninger, gater og parker' : { vinter: 'Skiløyper', sykkel: 'Stier og bygninger' }[stil as string] ?? 'Bygninger'} © OpenStreetMap-bidragsytere. {by ? 'Høyder og vann' : 'Resten av kartet'} © Kartverket.</p>
      </div>
      <form onSubmit={send} className="min-w-0">
        <h1 className="text-white text-[34px] md:text-[44px]">{v.tittel}</h1>
        <Valg navn="stil" tittel="Utseende" valg={stiler} verdi={stil} sett={(x) => { setStil(x); setLagt(false); }} />
        <p className="mt-2 text-[15px]">{{ vinter: 'Hvitt terreng med skiløyper, veger og vann.', sommer: `Fem farger: grønn skog, sandfarget åpent land, ${km <= MAKS_TETT ? 'grå bygninger' : km <= MAKS_HUS ? 'grå tettsteder og gårder' : 'grå tettsteder'}, blått vann, og svarte veger${pusle ? '.' : ' og ramme.'}${km > MAKS_TETT ? ` Alle hus i tettstedene vises når området er ${MAKS_TETT} km eller mindre.` : ''}`, sykkel: `Stier som er registrert for terrengsykling, er røde og hele. ${km <= 8 ? 'Andre stier er stiplet. ' : ''}Stiene hentes fra OpenStreetMap, og du kan be om endringer i forslaget du får.`, lys: 'Hvit bakke, grå bygninger og gater, og blått vann.', farger: 'Fem farger: hvite bygninger, grønne parker, blått vann, sandfarget bakke, og svarte gater, landemerker og ramme.' }[stil]}</p>
        {pusle && <><Valg navn="relieff" tittel="Form" valg={[['flatt', 'Flatt'], ['3d', '3D-terreng']]} verdi={relieff ? '3d' : 'flatt'} sett={(x) => { setRelieff(x === '3d'); setLagt(false); }} />
          <p className="mt-2 text-[15px]">{relieff ? 'Fjell og daler er formet i brikkene, med litt overdrevne høyder.' : 'Jevn overflate, der høydekurver viser terrenget.'}</p></>}
        {by && <Valg navn="bygg" tittel="Bygninger" valg={[['ja', 'Med bygninger i 3D'], ['nei', 'Uten bygninger']]} verdi={bygg ? 'ja' : 'nei'} sett={(x) => { setBygg(x === 'ja'); setLagt(false); }} />}
        {v.maksMaal > 0 && <Valg navn="fasong" tittel="Fasong" valg={FASONGER} verdi={fasong} sett={(x) => setFasong(x)} />}
        <Valg navn="km" tittel="Hvor stort område" valg={[...v.utsnitt, ...(v.utsnitt.includes(km) ? [] : [km])].map((x) => [String(x), `${v.utsnitt.includes(x) ? '' : 'Ditt utsnitt: '}${fasong === 'rund' ? lengde(x) : flatemaal(x, f)}`])} verdi={String(km)} sett={(x) => setKm(Number(x))} />
        <p className="mt-2 text-[15px]">{fasong === 'rund' && 'Målt tvers over kartet. '}{passer(km)}</p>
        <Valg navn="str" tittel={pusle ? 'Størrelse på puslespillet' : 'Størrelse på modellen, uten ramme'} valg={[...faste.map((x) => [`${x.b}`, fasong === 'rund' ? `${x.b} cm` : kartmaal(x.b, hoydeFor(fasong, x.b, x.h))] as [string, string]), ...(v.maksMaal ? [['egne', 'Egne mål'] as [string, string]] : [])]} verdi={egne ? 'egne' : `${mal.b}`} sett={(x) => { setEgne(x === 'egne'); if (x !== 'egne') setMal(faste.find((m) => `${m.b}` === x)!); }} />
        {egne && (
          <div className="mt-3 flex flex-wrap gap-4">
            {([['b', fasong === 'rund' ? 'Diameter' : 'Bredde'], ...(fasong === 'firkant' ? [['h', 'Høyde']] : [])] as ['b' | 'h', string][]).map(([k, n]) => (
              <label key={k} className="block">{n} (cm)<input type="number" inputMode="numeric" min={MIN_KART} max={v.maksMaal} step={1} value={mal[k] || ''} onChange={(e) => setMal({ ...mal, [k]: Math.round(Number(e.target.value)) })} className="mt-1 block w-28 rounded-md border border-[#777b73] bg-[#262924] px-3 min-h-11 text-white" /></label>
            ))}
            <p role="status" className={`w-full text-[15px] ${riktig ? '' : 'text-[#ff8a7d]'}`}>{riktig ? `Fra ${MIN_KART} til ${v.maksMaal} cm.` : `Skriv hele centimeter fra ${MIN_KART} til ${v.maksMaal}.`}</p>
          </div>
        )}
        {pusle && <Valg navn="brikker" tittel="Antall brikker" valg={mulige.map((n) => [`${n}`, `${n * n}`])} verdi={`${brikker}`} sett={(x) => { setOnsket(Number(x)); setLagt(false); }} />}
        {pusle && <p className="mt-2 text-[15px]">Brikkene blir omtrent {String(Math.round((mal.b / brikker!) * 10) / 10).replace('.', ',')} cm brede.</p>}
        <p className="mt-2 text-[15px]">Målestokken blir omtrent {malestokk(valg, km)}.</p>
        {v.maksMaal > PLATE && (
          <div className="mt-3 rounded-md border border-[#4a4e46] bg-[#22251f] px-4 py-3 text-[15px]">
            <p><strong className="text-white">Prisen gjør et hopp når en side er over {PLATE} cm.</strong> Da må kartet printes i flere plater som settes sammen, og du vil se tynne skjøter mellom dem.{hopp && ` ${kartmaal(PLATE, PLATE)} koster fra ${kr(hopp[0])}, mens ${kartmaal(PLATE + 1, PLATE + 1)} koster fra ${kr(hopp[1])}.`}</p>
            {antPlater > 1 && <p className="mt-1.5 text-white">Kartet ditt printes i {antPlater} plater.</p>}
          </div>
        )}
        {by && bygg && antall && lager === 'klar' && (
          <p className="mt-3 text-[15px]" aria-live="polite"><span className="text-white">{antall.med.toLocaleString('nb-NO')} av {antall.alle.toLocaleString('nb-NO')} bygg er store nok til å printes.</span>{antall.tak && ' Takene er formet etter Kartverkets laserdata.'} Et bygg må være minst {String(MINSTE_BYGG).replace('.', ',')} mm bredt på modellen, det vil si {((MINSTE_BYGG / (Math.max(f.b, f.h) * 10)) * km * 1000).toLocaleString('nb-NO', { maximumFractionDigits: 1 })} meter i virkeligheten.{antall.med < antall.alle * 0.8 && ' Velg et mindre område eller en større modell for å få med flere.'}</p>
        )}
        {pusle && <>
          {([['Tittel', navn, setNavn, MAKS_NAVN, 'For eksempel Bymarka'], ['Liten tekst under', under, setUnder, MAKS_UNDER, 'For eksempel Til pappa 2027']] as const).map(([n, x, sett, maks, eks]) => (
            <label key={n} className="mt-6 block font-semibold text-white">{n} <span className="font-normal text-tekst">(valgfritt)</span>
              <input value={x} maxLength={maks} onChange={(e) => { sett(e.target.value); setLagt(false); }} placeholder={eks} className="mt-2 block w-full rounded-md border border-[#777b73] bg-[#262924] px-4 min-h-12 font-normal text-white" />
            </label>
          ))}
          {felt && <>
            <Valg navn="plass" tittel="Hvor teksten skal stå" valg={PLASSER} verdi={plass} sett={(x) => { setPlass(x); setLagt(false); }} />
            {navn.trim() && <Valg navn="tekst" tittel="Størrelse på tittelen" valg={TEKSTSTR} verdi={tekst} sett={(x) => { setTekst(x); setLagt(false); }} />}
            <p role="status" className={`mt-2 text-[15px] ${felt.passer ? '' : 'text-[#ff8a7d]'}`}>{felt.passer ? `${navn.trim() ? 'Tittelen' : 'Teksten'} får ${String(Math.round(felt.linjer[0].mm * 10) / 10).replace('.', ',')} mm høye bokstaver. Minste høyde er ${MINSTE_BOKSTAV} mm, så teksten blir tydelig i printen.` : `Teksten er for lang til å bli tydelig i printen. Bruk færre tegn${f.b < 24 ? ', eller velg et større puslespill' : ''}.`}</p>
          </>}
        </>}
        {!pusle && <><label className="mt-7 block font-semibold text-white">Navn på kartet <span className="font-normal text-tekst">(valgfritt)</span>
          <input value={navn} maxLength={MAKS_NAVN} onChange={(e) => { setNavn(e.target.value); setLagt(false); }} placeholder={by ? 'For eksempel Trondheim' : 'For eksempel Bymarka'} className="mt-2 block w-full rounded-md border border-[#777b73] bg-[#262924] px-4 min-h-12 font-normal text-white" />
        </label>
        <fieldset className="mt-6">
          <legend className="font-semibold text-white">Vis på rammen</legend>
          <div className="mt-1 flex flex-wrap gap-x-7">
            {([['Nordpil', nord, setNord], ['Målestokk', skala, setSkala]] as const).map(([n, pa, sett]) => (
              <label key={n} className="flex min-h-11 cursor-pointer items-center gap-3"><input type="checkbox" checked={pa} onChange={(e) => { sett(e.target.checked); setLagt(false); }} className="size-5 accent-gronn" />{n}</label>
            ))}
          </div>
        </fieldset></>}
        <Prisboks deler={prisdeler(v, { valg, utsnitt: { stil, bygg, fasong, relieff } })} frakt={portoFor(v, butikk, valg, prisdeler(v, { valg, utsnitt: { stil, bygg, fasong, relieff } }).reduce((s, [, o]) => s + o, 0)).ore} til={[v.etter, v.garanti].filter(Boolean)} />
        <div className="mt-6">
          {lagt ? <a href="#kurv" className="knapp fylt">Gå til handlekurven</a> : <button disabled={!!feil || !riktig || felt?.passer === false} className="knapp fylt disabled:opacity-50 disabled:cursor-default">Legg i handlekurven</button>}
          <p role="status" className="mt-3 min-h-7">{lagt && 'Lagt i handlekurven.'}</p>
        </div>
      </form>
    </div>
  );
}
