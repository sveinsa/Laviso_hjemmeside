// Hus og stier for terrengsykling fra OpenStreetMap, til kartene over terreng.
import { hjorner, type Utsnitt } from '../../delt/kart';
import { overpass } from './osm';

type Linje = [number, number][];
/** hus er [sør, vest, nord, øst]. stier er merket for terrengsykling, andre er vanlige stier der sykling ikke er forbudt. */
export interface Osmkart { hus: [number, number, number, number][]; stier: Linje[]; andre: Linje[] }
/** På større kart blir husene for små til å skilles fra hverandre, og da vises tettstedene som flater */
export const MAKS_HUS = 12;
/** Inne i tettsteder står husene så tett at de bare kan skilles på de minste områdene */
export const MAKS_TETT = 4;
/** Vanlige stier tas bare med på mindre kart, så stiene for terrengsykling synes */
const MAKS_ANDRE = 8;
let sist: { n: string; d: Osmkart } | undefined;

export async function hentSti(u: Utsnitt, signal: AbortSignal, sykkel: boolean, km = u.km): Promise<Osmkart> {
  const h = hjorner(u), b = `(${[h.s, h.v, h.n, h.o].map((x) => x.toFixed(4)).join()})`, hus = km <= MAKS_HUS, n = [b, sykkel, hus, km <= MAKS_ANDRE].join(); // et dreid kart hentes med litt større område, så km er siden kunden har valgt
  if (sist?.n === n) return sist.d;
  const lov = '["bicycle"!~"^(no|dismount)$"]', sok: string[] = [];
  // out count skiller gruppene i svaret
  if (sykkel) sok.push(`(way["highway"~"^(path|bridleway)$"]["mtb:scale"]${lov}${b};way["highway"="track"]["mtb:scale"~"^[1-6]"]${lov}${b};way["highway"="path"]["path"="mtb"]${lov}${b};way["highway"]["mtb"~"^(yes|designated)$"]${lov}${b};way["highway"="path"]["bicycle"="designated"]${b};)->.a;rel["route"="mtb"]${b}->.r;way(r.r)${b}->.m;(.a;.m;)->.t;.t out ids geom qt 5000;.t out count;way["highway"="path"]${lov}["sac_scale"!~"alpine"]${b}->.p;(.p; - .t;);out ids geom qt 5000;out count;`);
  if (hus) sok.push(`way["building"]["building"!="no"]${b};out ids bb qt 40000;`);
  if (!sok.length) return { hus: [], stier: [], andre: [] };
  const d: Osmkart = { hus: [], stier: [], andre: [] }; let gruppe = sykkel ? 0 : 2;
  try {
    for (const e of await overpass(`[out:json][timeout:20];${sok.join('')}`, signal)) {
      if (e.type === 'count') gruppe++;
      else if (gruppe === 2) { const q = e.bounds; if (q) d.hus.push([q.minlat, q.minlon, q.maxlat, q.maxlon]); }
      else (gruppe ? d.andre : d.stier).push((e.geometry ?? []).filter(Boolean).map((p: any) => [p.lat, p.lon]));
    }
  } catch (e) { if (sykkel || signal.aborted) throw e; return d; } // sommerkartet kan vises uten hus
  if (km > MAKS_ANDRE && d.stier.length) d.andre = [];
  sist = { n, d }; return d;
}
