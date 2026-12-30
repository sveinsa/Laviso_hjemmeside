// Reglene for kartutsnitt. Brukes av kartvelgeren og av serveren.
import { lesMaal, TILLATT } from './skilt';
export interface Utsnitt { lat: number; lon: number; km: number; navn: string; sted: string; stil: Stil; /** Målene på modellen i cm */ b: number; h: number; fasong: Fasong; /** Bare for bykart */ bygg?: boolean; /** Nordpil og målestokk på rammen. De er med hvis ikke annet er valgt. */ nord?: boolean; skala?: boolean }
export type Fasong = 'firkant' | 'rund' | 'sekskant';
export const FASONGER: [Fasong, string][] = [['firkant', 'Firkant'], ['rund', 'Rund'], ['sekskant', 'Sekskant']];
export type Karttype = 'terreng' | 'by';
export type Stil = 'vinter' | 'sommer' | 'lys' | 'farger';
/** Den første er uten tillegg i prisen */
/** Filamentene hvert kart trenger, med svart ramme og hvit skrift på den */
export const KARTFILAMENT: Record<Stil, string[]> = { vinter: ['Svart', 'Hvit', 'Rød', 'Blå', 'Grå'], sommer: ['Svart', 'Hvit', 'Blå', 'Grå', 'Grønn', 'Beige'], lys: ['Svart', 'Hvit', 'Blå', 'Grå'], farger: ['Svart', 'Hvit', 'Blå', 'Grønn', 'Beige'] };
export const KARTSTILER: Record<Karttype, [Stil, string][]> = { terreng: [['vinter', 'Vinter'], ['sommer', 'Sommer']], by: [['lys', 'Klassisk'], ['farger', 'Farger']] };
const stilnavn: Record<Stil, string> = { vinter: 'vinterkart', sommer: 'sommerkart', lys: 'bykart, klassisk', farger: 'bykart i farger' };
/** 0,5 km skrives som 500 m */
export const lengde = (km: number) => (km < 1 ? `${Math.round(km * 1000)} m` : `${String(km).replace('.', ',')} km`);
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
export const MAKS_NAVN = 24;

/** Leser og kontrollerer et utsnitt. Gir en feilmelding hvis noe ikke stemmer. */
export function lesUtsnitt(r: any, tillatt: number[], type: Karttype, maal: { b: number; h: number } | null): Utsnitt | string {
  if (!r || typeof r !== 'object') return 'Velg et område på kartet.';
  const { lat, lon, km } = r, fasong: Fasong = r.fasong ?? 'firkant';
  if (!maal) return 'Velg størrelse på kartet.';
  if (!FASONGER.some(([f]) => f === fasong) || hoydeFor(fasong, maal.b, maal.h) !== maal.h) return 'Velg fasong på kartet.';
  if (!tillatt.includes(km)) return 'Velg hvor stort område kartet skal vise.';
  // Grov ramme rundt Norge med Svalbard. Kartvelgeren sjekker mot kommunegrensene.
  if (typeof lat !== 'number' || typeof lon !== 'number' || !(lat > 57.5 && lat < 81.5 && lon > 4 && lon < 34)) return 'Utsnittet må ligge i Norge.';
  if (!KARTSTILER[type].some(([s]) => s === r.stil)) return 'Velg hvordan kartet skal se ut.';
  const navn = String(r.navn ?? '').trim().replace(/ +/g, ' '), sted = String(r.sted ?? '').trim();
  if (navn.length > MAKS_NAVN || !TILLATT.test(navn)) return `Navnet på kartet kan ha ${MAKS_NAVN} vanlige bokstaver og tall.`;
  if (!/^[\p{L} .,\-–/()]{0,60}$/u.test(sted)) return 'Stedet kunne ikke leses.';
  return { lat: Math.round(lat * 1e5) / 1e5, lon: Math.round(lon * 1e5) / 1e5, km, navn, sted, stil: r.stil, b: maal.b, h: maal.h, fasong, nord: r.nord !== false, skala: r.skala !== false, ...(type === 'by' && { bygg: r.bygg === true }) };
}
export function hjorner({ lat, lon, km, b, h }: { lat: number; lon: number; km: number; b: number; h: number }) {
  const [x, y] = halv({ b, h }), grad = km / 2 / 111.32, dy = grad * y, dx = (grad * x) / Math.cos((lat * Math.PI) / 180);
  return { s: lat - dy, n: lat + dy, v: lon - dx, o: lon + dx };
}
/** «24 × 24 cm» og 12 km gir 1:50 000 */
export const malestokk = (valg: string, km: number) => {
  const m = lesMaal(valg); if (!m) return '';
  const t = (km * 100_000) / Math.max(m.b, m.h);
  return `1:${String(t >= 10_000 ? Math.round(t / 1000) * 1000 : Math.round(t / 100) * 100).replace(/\B(?=(\d{3})+$)/g, '\u00a0')}`;
};
export const beskrivUtsnitt = (u: Utsnitt) => [stilnavn[u.stil], u.bygg !== undefined && (u.bygg ? 'med bygg' : 'uten bygg'), flatemaal(u.km, u), u.fasong === 'rund' ? 'rundt' : u.fasong === 'sekskant' && 'sekskantet', u.nord === false && 'uten nordpil', u.skala === false && 'uten målestokk', plater(u) > 1 && `printes i ${plater(u)} plater`, u.sted, `midtpunkt ${u.lat.toFixed(5)}, ${u.lon.toFixed(5)}`, u.navn && `navn på kartet: «${u.navn}»`].filter(Boolean).join(', ');
/** Utsnittet som GeoJSON, til å lage modellen fra */
export const geojson = (u: Utsnitt) => {
  const h = hjorner(u), r = (x: number) => Math.round(x * 1e6) / 1e6, [x, y] = halv(u);
  const ring = omriss(u).map(([a, c]) => [u.lon + ((a / x) * (h.o - h.v)) / 2, u.lat + ((c / y) * (h.n - h.s)) / 2]);
  return JSON.stringify({ type: 'Feature', properties: { navn: u.navn, stil: u.stil, ...(u.bygg !== undefined && { bygg: u.bygg }), sted: u.sted, km: u.km, storrelse: kartmaal(u.b, u.h), fasong: u.fasong, plater: plater(u), midtpunkt: [u.lon, u.lat] }, geometry: { type: 'Polygon', coordinates: [[...ring, ring[0]].map((p) => p.map(r))] } });
};
