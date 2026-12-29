// Reglene for kartutsnitt. Brukes av kartvelgeren og av serveren.
import { lesMaal, TILLATT } from './skilt';
export interface Utsnitt { lat: number; lon: number; km: number; navn: string; sted: string; stil: keyof typeof KARTSTILER }
export const KARTSTILER = { vinter: 'Vinter', sommer: 'Sommer' } as const;
export const MAKS_NAVN = 24;

/** Leser og kontrollerer et utsnitt. Gir en feilmelding hvis noe ikke stemmer. */
export function lesUtsnitt(r: any, tillatt: number[]): Utsnitt | string {
  if (!r || typeof r !== 'object') return 'Velg et område på kartet.';
  const { lat, lon, km } = r;
  if (!tillatt.includes(km)) return 'Velg hvor stort område kartet skal vise.';
  // Grov ramme rundt Norge med Svalbard. Kartvelgeren sjekker mot kommunegrensene.
  if (typeof lat !== 'number' || typeof lon !== 'number' || !(lat > 57.5 && lat < 81.5 && lon > 4 && lon < 34)) return 'Utsnittet må ligge i Norge.';
  if (r.stil !== 'vinter' && r.stil !== 'sommer') return 'Velg sommer eller vinter.';
  const navn = String(r.navn ?? '').trim().replace(/ +/g, ' '), sted = String(r.sted ?? '').trim();
  if (navn.length > MAKS_NAVN || !TILLATT.test(navn)) return `Navnet på kartet kan ha ${MAKS_NAVN} vanlige bokstaver og tall.`;
  if (!/^[\p{L} .,\-–/()]{0,60}$/u.test(sted)) return 'Stedet kunne ikke leses.';
  return { lat: Math.round(lat * 1e5) / 1e5, lon: Math.round(lon * 1e5) / 1e5, km, navn, sted, stil: r.stil };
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
export const beskrivUtsnitt = (u: Utsnitt) => [`${KARTSTILER[u.stil].toLowerCase()}kart`, `${u.km} × ${u.km} km`, u.sted, `midtpunkt ${u.lat.toFixed(5)}, ${u.lon.toFixed(5)}`, u.navn && `navn på kartet: «${u.navn}»`].filter(Boolean).join(', ');
/** Utsnittet som GeoJSON, til å lage modellen fra */
export const geojson = (u: Utsnitt) => {
  const h = hjorner(u), r = (x: number) => Math.round(x * 1e6) / 1e6;
  return JSON.stringify({ type: 'Feature', properties: { navn: u.navn, stil: u.stil, sted: u.sted, km: u.km, midtpunkt: [u.lon, u.lat] }, geometry: { type: 'Polygon', coordinates: [[[h.v, h.s], [h.o, h.s], [h.o, h.n], [h.v, h.n], [h.v, h.s]].map((p) => p.map(r))] } });
};
