// Reglene for kartutsnitt. Brukes av kartvelgeren og av serveren.
import { lesMaal, TILLATT } from './skilt';
export interface Utsnitt { lat: number; lon: number; km: number; navn: string; sted: string; stil: Stil; /** Bare for bykart */ bygg?: boolean }
export type Karttype = 'terreng' | 'by';
export type Stil = 'vinter' | 'sommer' | 'lys' | 'farger';
/** Den første er uten tillegg i prisen */
export const KARTSTILER: Record<Karttype, [Stil, string][]> = { terreng: [['vinter', 'Vinter'], ['sommer', 'Sommer']], by: [['lys', 'Klassisk'], ['farger', 'Farger']] };
const stilnavn: Record<Stil, string> = { vinter: 'vinterkart', sommer: 'sommerkart', lys: 'bykart, klassisk', farger: 'bykart i farger' };
/** 0,5 km skrives som 500 m */
export const lengde = (km: number) => (km < 1 ? `${Math.round(km * 1000)} m` : `${String(km).replace('.', ',')} km`);
export const flatemaal = (km: number) => { const [t, e] = lengde(km).split(' '); return `${t} × ${t} ${e}`; };
export const MAKS_NAVN = 24;

/** Leser og kontrollerer et utsnitt. Gir en feilmelding hvis noe ikke stemmer. */
export function lesUtsnitt(r: any, tillatt: number[], type: Karttype): Utsnitt | string {
  if (!r || typeof r !== 'object') return 'Velg et område på kartet.';
  const { lat, lon, km } = r;
  if (!tillatt.includes(km)) return 'Velg hvor stort område kartet skal vise.';
  // Grov ramme rundt Norge med Svalbard. Kartvelgeren sjekker mot kommunegrensene.
  if (typeof lat !== 'number' || typeof lon !== 'number' || !(lat > 57.5 && lat < 81.5 && lon > 4 && lon < 34)) return 'Utsnittet må ligge i Norge.';
  if (!KARTSTILER[type].some(([s]) => s === r.stil)) return 'Velg hvordan kartet skal se ut.';
  const navn = String(r.navn ?? '').trim().replace(/ +/g, ' '), sted = String(r.sted ?? '').trim();
  if (navn.length > MAKS_NAVN || !TILLATT.test(navn)) return `Navnet på kartet kan ha ${MAKS_NAVN} vanlige bokstaver og tall.`;
  if (!/^[\p{L} .,\-–/()]{0,60}$/u.test(sted)) return 'Stedet kunne ikke leses.';
  return { lat: Math.round(lat * 1e5) / 1e5, lon: Math.round(lon * 1e5) / 1e5, km, navn, sted, stil: r.stil, ...(type === 'by' && { bygg: r.bygg === true }) };
}
export function hjorner({ lat, lon, km }: { lat: number; lon: number; km: number }) {
  const dy = km / 2 / 111.32, dx = dy / Math.cos((lat * Math.PI) / 180);
  return { s: lat - dy, n: lat + dy, v: lon - dx, o: lon + dx };
}
/** «24 × 24 cm» og 12 km gir 1:50 000 */
export const malestokk = (valg: string, km: number) => {
  const m = lesMaal(valg); if (!m) return '';
  const t = (km * 100_000) / m.b;
  return `1:${String(t >= 10_000 ? Math.round(t / 1000) * 1000 : Math.round(t / 100) * 100).replace(/\B(?=(\d{3})+$)/g, '\u00a0')}`;
};
export const beskrivUtsnitt = (u: Utsnitt) => [stilnavn[u.stil], u.bygg !== undefined && (u.bygg ? 'med bygg' : 'uten bygg'), flatemaal(u.km), u.sted, `midtpunkt ${u.lat.toFixed(5)}, ${u.lon.toFixed(5)}`, u.navn && `navn på kartet: «${u.navn}»`].filter(Boolean).join(', ');
/** Utsnittet som GeoJSON, til å lage modellen fra */
export const geojson = (u: Utsnitt) => {
  const h = hjorner(u), r = (x: number) => Math.round(x * 1e6) / 1e6;
  return JSON.stringify({ type: 'Feature', properties: { navn: u.navn, stil: u.stil, ...(u.bygg !== undefined && { bygg: u.bygg }), sted: u.sted, km: u.km, midtpunkt: [u.lon, u.lat] }, geometry: { type: 'Polygon', coordinates: [[[h.v, h.s], [h.o, h.s], [h.o, h.n], [h.v, h.n], [h.v, h.s]].map((p) => p.map(r))] } });
};
