// Reglene for kartutsnitt. Brukes av kartvelgeren og av serveren.
import { lesMaal, TILLATT } from './skilt';
export interface Utsnitt { lat: number; lon: number; km: number; navn: string; sted: string; stil: Stil; /** Målene på modellen i cm */ b: number; h: number; fasong: Fasong; /** Bare for bykart */ bygg?: boolean; /** Nordpil og målestokk på rammen. De er med hvis ikke annet er valgt. */ nord?: boolean; skala?: boolean; /** Hele grader utsnittet er dreid med klokka, fra -180 til 180. Mangler når nord er rett opp. */ rot?: number; /** Bare for puslespill: antall brikker langs hver side */ brikker?: number; /** Puslespill med terrenget i 3D. Ellers er det flatt. */ relieff?: boolean; /** Bare for puslespill: liten tekst under tittelen, hvor feltet står og hvor store bokstavene er. Tittelen ligger i navn. */ under?: string; plass?: Plass; tekst?: Tekststr }
export type Plass = 'nv' | 'n' | 'no' | 'sv' | 's' | 'so';
export type Tekststr = 'liten' | 'vanlig' | 'stor';
export const PLASSER: [Plass, string][] = [['nv', 'Oppe til venstre'], ['n', 'Oppe i midten'], ['no', 'Oppe til høyre'], ['sv', 'Nede til venstre'], ['s', 'Nede i midten'], ['so', 'Nede til høyre']];
export const TEKSTSTR: [Tekststr, string][] = [['liten', 'Liten'], ['vanlig', 'Vanlig'], ['stor', 'Stor']];
export type Fasong = 'firkant' | 'rund' | 'sekskant';
export const FASONGER: [Fasong, string][] = [['firkant', 'Firkant'], ['rund', 'Rund'], ['sekskant', 'Sekskant']];
export type Karttype = 'terreng' | 'by';
export type Stil = 'vinter' | 'sommer' | 'sykkel' | 'lys' | 'farger';
/** Den første er uten tillegg i prisen */
/** Filamentene hvert kart trenger. Rammen er en egen del, og printes for seg. */
export const KARTFILAMENT: Record<Stil, string[]> = { vinter: ['Hvit', 'Rød', 'Blå', 'Grå'], sommer: ['Svart', 'Blå', 'Grå', 'Grønn', 'Beige'], sykkel: ['Hvit', 'Rød', 'Blå', 'Svart', 'Lys grønn'], lys: ['Hvit', 'Blå', 'Grå'], farger: ['Svart', 'Hvit', 'Blå', 'Grønn', 'Beige'] };
export const KARTSTILER: Record<Karttype, [Stil, string][]> = { terreng: [['vinter', 'Vinter'], ['sommer', 'Sommer'], ['sykkel', 'Terrengsykling']], by: [['lys', 'Klassisk'], ['farger', 'Farger']] };
const stilnavn: Record<Stil, string> = { vinter: 'vinterkart', sommer: 'sommerkart', sykkel: 'sykkelkart med stier', lys: 'bykart, klassisk', farger: 'bykart i farger' };
/** 0,5 km skrives som 500 m */
export const lengde = (km: number) => (km < 1 ? `${Math.round(km * 1000)} m` : `${String(km).replace('.', ',')} km`);
/** Kunden kan dra utsnittet til en hvilken som helst størrelse mellom den minste og den største. Hele 10 meter under 3 km, ellers hele 100. */
export const rundKm = (km: number) => (km < 3 ? Math.round(km * 100) / 100 : Math.round(km * 10) / 10);
export type Flate = Pick<Utsnitt, 'b' | 'h' | 'fasong'>;
/** Halve bredden og høyden når den lengste siden er 2 */
export const halv = ({ b, h }: { b: number; h: number }) => { const m = Math.max(b, h); return [b / m, h / m] as const; };
/** Området kartet viser. km er den lengste siden. */
export function flatemaal(km: number, f: Flate) {
  if (f.fasong === 'rund') return `${lengde(km)} i diameter`;
  const [x, y] = halv(f), rund = (v: number) => (km < 1 ? Math.round(v * 100) / 100 : Math.round(v * 10) / 10), [a, c] = [rund(km * x), rund(km * y)];
  if (km < 1) return `${Math.round(a * 1000)} × ${Math.round(c * 1000)} m`;
  return `${String(a).replace('.', ',')} × ${String(c).replace('.', ',')} km`;
}
/** Største kart på én byggeplate, og minste side, i cm */
export const PLATE = 24, MIN_KART = 10;
export const plater = ({ b, h }: { b: number; h: number }) => Math.ceil(b / PLATE) * Math.ceil(h / PLATE);
export const kartmaal = (b: number, h: number) => `${b} × ${h} cm`;
/** Høyden følger av bredden når kartet er rundt eller sekskantet */
export const hoydeFor = (fasong: Fasong, b: number, h: number) => (fasong === 'rund' ? b : fasong === 'sekskant' ? Math.round(b * 0.866) : h);
export const gyldigKart = (m: { b: number; h: number } | null, maks: number) => !!m && [m.b, m.h].every((x) => Number.isInteger(x) && x >= (MIN_KART * 0.8) && x <= maks) && Math.max(m.b, m.h) >= MIN_KART;
/** Omrisset mot klokka, med midten i 0 og lengste side lik 2. ut utvider det til ytterkanten av rammen. */
export function omriss(f: Flate, ut = 0): [number, number][] {
  const [x, y] = halv(f);
  if (f.fasong === 'rund') return Array.from({ length: 96 }, (_, i) => { const v = (i / 96) * 2 * Math.PI; return [Math.cos(v) * (x + ut), Math.sin(v) * (y + ut)]; });
  if (f.fasong === 'sekskant') { const k = (y + ut) / y, a = x * k, c = y * k; return [[a, 0], [a / 2, c], [-a / 2, c], [-a, 0], [-a / 2, -c], [a / 2, -c]]; }
  return [[-x - ut, -y - ut], [x + ut, -y - ut], [x + ut, y + ut], [-x - ut, y + ut]];
}
/** 1 på kanten av omrisset, mindre inni og større utenfor */
export function avstand(f: Flate, px: number, py: number) {
  const [x, y] = halv(f), a = Math.abs(px) / x, c = Math.abs(py) / y;
  return f.fasong === 'rund' ? Math.hypot(a, c) : f.fasong === 'sekskant' ? Math.max(c, a + c / 2) : Math.max(a, c);
}
/** Fra et punkt i modellen, med y oppover, til øst og nord på kartet */
export const dreid = (rot = 0) => { const v = (rot * Math.PI) / 180, c = Math.cos(v), s = Math.sin(v); return (x: number, y: number): [number, number] => [x * c + y * s, y * c - x * s]; };
export const dreietekst = (rot = 0) => (rot ? `dreid ${Math.abs(rot)}° ${rot > 0 ? 'med' : 'mot'} klokka` : '');
/** Kvadratet rett nord-sør som dekker utsnittet uansett hvor mye det er dreid */
export const dekker = <U extends { km: number; b: number; h: number }>(u: U) => ({ ...u, km: u.km * Math.hypot(...halv(u)), b: 10, h: 10, rot: undefined });
export const MAKS_NAVN = 24, MAKS_UNDER = 30;
/** Puslespill: brikker langs hver side. En brikke må være minst 3 cm. */
const BRIKKER = [4, 5, 6, 8], MIN_BRIKKE = 3;
export const brikkevalg = ({ b, h }: { b: number; h: number }) => BRIKKER.filter((n) => Math.min(b, h) / n >= MIN_BRIKKE);
/** Skillene mellom brikkene som linjer, der hele puslespillet går fra -1 til 1. Samme antall gir alltid samme mønster. */
export function kuttlinjer(n: number): [number, number][][] {
  let s = 7 + n; const tilf = () => (s = (s * 16807) % 2147483647) / 2147483647, d = 2 / n, ut: [number, number][][] = [];
  for (const loddrett of [true, false]) for (let i = 1; i < n; i++) {
    const l: [number, number][] = [];
    for (let j = 0; j < n; j++) {
      const v = tilf() < 0.5 ? -1 : 1, m = 0.5 + (tilf() - 0.5) * 0.12, r = 0.115, topp = 0.17;
      // Rett kant, smal hals og rund knott
      const p: [number, number][] = [[0, 0], [m - 0.075, 0.012]];
      for (let k = 0; k <= 16; k++) { const a = ((232 - k * 17.75) * Math.PI) / 180; p.push([m + r * Math.cos(a), topp + r * Math.sin(a)]); }
      p.push([m + 0.075, 0.012], [1, 0]);
      for (const [t, u] of p) { const a = -1 + (j + t) * d, b = -1 + i * d + u * v * d; l.push(loddrett ? [b, a] : [a, b]); }
    }
    ut.push(l);
  }
  return ut;
}

/** Leser og kontrollerer et utsnitt. Gir en feilmelding hvis noe ikke stemmer. */
export function lesUtsnitt(r: any, tillatt: number[], type: Karttype, maal: { b: number; h: number } | null, pusle = false): Utsnitt | string {
  if (!r || typeof r !== 'object') return 'Velg et område på kartet.';
  const { lat, lon, km } = r, fasong: Fasong = r.fasong ?? 'firkant';
  if (!maal) return 'Velg størrelse på kartet.';
  if (!FASONGER.some(([f]) => f === fasong) || hoydeFor(fasong, maal.b, maal.h) !== maal.h) return 'Velg fasong på kartet.';
  if (typeof km !== 'number' || !(km >= Math.min(...tillatt) && km <= Math.max(...tillatt)) || rundKm(km) !== km) return 'Velg hvor stort område kartet skal vise.';
  // Grov ramme rundt Norge med Svalbard. Kartvelgeren sjekker mot kommunegrensene.
  if (typeof lat !== 'number' || typeof lon !== 'number' || !(lat > 57.5 && lat < 81.5 && lon > 4 && lon < 34)) return 'Utsnittet må ligge i Norge.';
  if (!KARTSTILER[type].some(([s]) => s === r.stil)) return 'Velg hvordan kartet skal se ut.';
  const rot = r.rot ?? 0; if (!Number.isInteger(rot) || Math.abs(rot) > 180) return 'Kartet kan dreies fra -180 til 180 grader.';
  const navn = String(r.navn ?? '').trim().replace(/ +/g, ' '), sted = String(r.sted ?? '').trim();
  if (navn.length > MAKS_NAVN || !TILLATT.test(navn)) return `Navnet på kartet kan ha ${MAKS_NAVN} vanlige bokstaver og tall.`;
  if (!/^[\p{L} .,\-–/()]{0,60}$/u.test(sted)) return 'Stedet kunne ikke leses.';
  if (pusle && (fasong !== 'firkant' || !brikkevalg(maal).includes(r.brikker))) return 'Velg hvor mange brikker puslespillet skal ha.';
  const under = String(r.under ?? '').trim().replace(/ +/g, ' '), plass = r.plass ?? 's', tekst = r.tekst ?? 'vanlig';
  if (pusle && (under.length > MAKS_UNDER || !TILLATT.test(under))) return `Teksten under tittelen kan ha ${MAKS_UNDER} vanlige bokstaver og tall.`;
  if (pusle && (!PLASSER.some(([p]) => p === plass) || !TEKSTSTR.some(([p]) => p === tekst))) return 'Velg hvor tittelen skal stå.';
  if (pusle) return { lat: Math.round(lat * 1e5) / 1e5, lon: Math.round(lon * 1e5) / 1e5, km, navn, sted, stil: r.stil, b: maal.b, h: maal.h, fasong, brikker: r.brikker, relieff: r.relieff === true, ...(under && { under }), ...((navn || under) && { plass, tekst }), ...(rot && { rot }) };
  return { lat: Math.round(lat * 1e5) / 1e5, lon: Math.round(lon * 1e5) / 1e5, km, navn, sted, stil: r.stil, b: maal.b, h: maal.h, fasong, nord: r.nord !== false, skala: r.skala !== false, ...(rot && { rot }), ...(type === 'by' && { bygg: r.bygg === true }) };
}
export function hjorner({ lat, lon, km, b, h }: { lat: number; lon: number; km: number; b: number; h: number }) {
  const [x, y] = halv({ b, h }), grad = km / 2 / 111.32, dy = grad * y, dx = (grad * x) / Math.cos((lat * Math.PI) / 180);
  return { s: lat - dy, n: lat + dy, v: lon - dx, o: lon + dx };
}
/** Omrisset på kartet som [lon, lat] */
export function kartring(u: Flate & { lat: number; lon: number; km: number; rot?: number }) {
  const h = hjorner({ ...u, b: 1, h: 1 }), d = dreid(u.rot);
  return omriss(u).map(([x, y]) => { const [o, n] = d(x, y); return [u.lon + (o * (h.o - h.v)) / 2, u.lat + (n * (h.n - h.s)) / 2] as [number, number]; });
}
/** «24 × 24 cm» og 12 km gir 1:50 000 */
export const malestokk = (valg: string, km: number) => {
  const m = lesMaal(valg); if (!m) return '';
  const t = (km * 100_000) / Math.max(m.b, m.h);
  return `1:${String(t >= 10_000 ? Math.round(t / 1000) * 1000 : Math.round(t / 100) * 100).replace(/\B(?=(\d{3})+$)/g, '\u00a0')}`;
};
export const beskrivUtsnitt = (u: Utsnitt) => [stilnavn[u.stil], u.brikker && `${u.brikker ** 2} brikker, ${u.relieff ? 'terreng i 3D' : 'flatt'}`, u.bygg !== undefined && (u.bygg ? 'med bygg' : 'uten bygg'), flatemaal(u.km, u), u.fasong === 'rund' ? 'rundt' : u.fasong === 'sekskant' && 'sekskantet', u.nord === false && 'uten nordpil', u.skala === false && 'uten målestokk', dreietekst(u.rot), plater(u) > 1 && `printes i ${plater(u)} plater`, u.sted, `midtpunkt ${u.lat.toFixed(5)}, ${u.lon.toFixed(5)}`, u.navn && `${u.brikker ? 'tittel' : 'navn på kartet'}: «${u.navn}»`, u.under && `tekst${u.navn ? ' under' : ''}: «${u.under}»`, u.plass && `tekstfelt ${PLASSER.find(([p]) => p === u.plass)![1].toLowerCase()}, ${u.tekst === 'vanlig' ? 'vanlige' : u.tekst === 'liten' ? 'små' : 'store'} bokstaver`].filter(Boolean).join(', ');
/** Utsnittet som GeoJSON, til å lage modellen fra */
export const geojson = (u: Utsnitt, felt?: object) => {
  const r = (x: number) => Math.round(x * 1e6) / 1e6, ring = kartring(u);
  return JSON.stringify({ type: 'Feature', properties: { navn: u.navn, stil: u.stil, ...(u.bygg !== undefined && { bygg: u.bygg }), sted: u.sted, km: u.km, storrelse: kartmaal(u.b, u.h), fasong: u.fasong, rotasjon: u.rot ?? 0, ...(u.brikker && { puslespill: true, relieff: !!u.relieff, brikker: u.brikker ** 2, rutenett: `${u.brikker} x ${u.brikker}`, ...(felt && { tittelfelt_mm: felt }) }), plater: plater(u), midtpunkt: [u.lon, u.lat] }, geometry: { type: 'Polygon', coordinates: [[...ring, ring[0]].map((p) => p.map(r))] } });
};
