// Figuren av statusskiltet. Ramme, skyver og lys er bilder laget fra 3D-tegningen, med hull der panelet synes.
// Panelet tegnes under, så begge utgavene av skiltet vises med samme figur og vinkel.
import { statusblekk, type Statusskilt, type Vinkel } from '../../delt/status';
import { bilde } from '../innhold';
import { lastSkrift, type P } from './geometri';
import standard from './standardtekst.json';
import H from './statusfigur.json';
import { lagPanel, type Panel } from './status';

/** Omriss i mm fra midten av panelet, og fargen på dem */
export type Lag = { stier: P[][]; farge: string }[];
const halv = (s: -1 | 1): P[][] => [[[0, -15], [s * 50, -15], [s * 50, 15], [0, 15]]];
export const STANDARD: Lag = [{ stier: halv(-1), farge: '#1c63b8' }, { stier: halv(1), farge: '#cf3a2f' }, ...standard.map((stier) => ({ stier: stier as P[][], farge: '#ffffff' }))];
export const egneLag = (p: Panel, s: Statusskilt, hex: (navn: string) => string): Lag => [
  ...([-1, 1] as const).map((x, i) => ({ stier: halv(x), farge: hex(s.bakgrunn[i]) })),
  ...p.tekst.map((f, i) => ({ stier: f.flatMap((x) => [x.ytre, ...x.hull]), farge: hex(statusblekk(s.bakgrunn[i])) })),
];
export const panelFor = async (s: Statusskilt) => lagPanel(s, await lastSkrift('rund'));

export const SISTE = 10, B = 960, HOYDE = 720;
const bilder = new Map<string, Promise<HTMLImageElement>>(), klare = new Map<string, HTMLImageElement>();
/** Skyveren fra 0, som dekker venstre side, til SISTE, som dekker høyre */
export function hent(v: Vinkel, nr: number) {
  const id = `${v}-${String(nr).padStart(2, '0')}`;
  if (!bilder.has(id)) bilder.set(id, new Promise((ok, feil) => { const i = new Image(); i.onload = () => { klare.set(id, i); ok(i); }; i.onerror = () => { bilder.delete(id); feil(new Error('Fikk ikke lastet bildet av skiltet.')); }; i.src = bilde(`bilder/statusskilt/${id}.webp`); }));
  return bilder.get(id)!;
}
/** Nærmeste stilling som er lastet */
function naermest(v: Vinkel, nr: number) { for (let d = 0; d <= SISTE; d++) for (const n of [nr - d, nr + d]) { const i = klare.get(`${v}-${String(n).padStart(2, '0')}`); if (i) return i; } }

/** plass: fra -1, der skyveren dekker venstre side, til 1, der den dekker høyre */
export function tegnFigur(c: CanvasRenderingContext2D, v: Vinkel, lag: Lag, plass: number, y = 0, b = c.canvas.width, merke = true) {
  const ramme = naermest(v, Math.round(((plass + 1) / 2) * SISTE)); if (!ramme) return false;
  const h = H[v], k = b / 1600;
  c.save(); c.translate(0, y); c.beginPath(); c.rect(0, 0, b, b * 0.75); c.clip();
  for (const { stier, farge } of lag) {
    c.fillStyle = farge; c.beginPath();
    for (const q of stier) { q.forEach(([x, z], i) => { const w = h[6] * x + h[7] * z + 1, a = (k * (h[0] * x + h[1] * z + h[2])) / w, d = (k * (h[3] * x + h[4] * z + h[5])) / w; if (i) c.lineTo(a, d); else c.moveTo(a, d); }); c.closePath(); }
    c.fill('evenodd');
  }
  c.drawImage(ramme, 0, 0, b, b * 0.75);
  if (merke) { c.fillStyle = '#2b2d2a'; c.font = `600 ${b * 0.036}px "Hanken Grotesk Variable", sans-serif`; c.textBaseline = 'top'; c.fillText(v === 'flat' ? 'Flat' : 'Skrå, 15 grader', b * 0.032, b * 0.03); }
  c.restore(); return true;
}
