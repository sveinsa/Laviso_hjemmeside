// Panelet i statusskiltet: hvit bakplate, to fargefelt og teksten i flukt med dem. Målene er de samme som i det ferdige skiltet,
// så panelet passer rett i bunnen, og de grå delene er uendret.
import { statusblekk, STATUSLINJER, type Statusskilt } from '../../delt/status';
import { aapne, areal, avrundet, boks, flytt, inn, slaSammen, tilFlater, type Flate, type P, type Skrift } from './geometri';

/** Mål i mm. Synsfeltet er det skyveren ikke dekker. */
export const PANEL = { b: 97.1, h: 27.1, r: 4.5, bak: 1, felt: 0.6 }, SYN = { x: 23.85, b: 46, h: 25 };
/** Med en 0,4 mm dyse må strekene være to strenger brede. I denne skriften gir det bokstaver på 5 mm. */
export const MINSTE_BOKSTAV = 5;
const STORSTE = 9.5, PLASS = { b: 40.5, h: 20 }, HV = 690;
export interface Panel { bak: P[]; felt: [Flate[], Flate[]]; tekst: [Flate[], Flate[]]; hoyde: [number, number]; feil: string }

/** Alle måtene å dele ordene på linjer. Har kunden brukt linjeskift, gjelder de. */
function delinger(t: string): string[][] {
  if (t.includes('\n')) return [t.split('\n')];
  const ord = t.split(' '), r: string[][] = [[t]];
  for (let i = 1; i < ord.length; i++) { const a = ord.slice(0, i).join(' '); r.push([a, ord.slice(i).join(' ')]); for (let j = i + 1; j < ord.length; j++) r.push([a, ord.slice(i, j).join(' '), ord.slice(j).join(' ')]); }
  return r.filter((l) => l.length <= STATUSLINJER);
}
function sats(linjer: string[], skrift: Skrift): P[][] {
  const alle: P[][] = []; let bunn = 0;
  linjer.forEach((t, i) => {
    const rad: P[][] = [], b = [...t]; let x = 0;
    b.forEach((c, j) => { const g = skrift.tegn[c]; if (!g) return; for (const p of g.p) rad.push(p.map(([a, d]) => [a + x, d] as P)); x += g.b + 20 + (skrift.knip[c + b[j + 1]] ?? 0); });
    if (!rad.length) return;
    // Linjene står så tett som bokstavene tillater
    const k = boks(rad), y = i ? Math.max(bunn + 110 - k.y0, bunn + 110 + HV) : 0;
    alle.push(...rad.map((p) => p.map(([a, d]) => [a - (k.x0 + k.x1) / 2, d + y] as P))); bunn = y + k.y1;
  });
  return alle;
}
export function lagPanel(s: Statusskilt, skrift: Skrift): Panel {
  let feil = '';
  const bak = avrundet(PANEL.b, PANEL.h, PANEL.r), hoyde: [number, number] = [0, 0];
  const deler = [-1, 1].map((side, i) => {
    let best: { p: P[][]; s: number } | undefined;
    for (const l of delinger(s.tekst[i])) { const p = sats(l, skrift); if (!p.length) continue; const k = boks(p), m = Math.min(PLASS.b / k.b, PLASS.h / k.h, STORSTE / HV); if (!best || m > best.s * 1.02) best = { s: m, p: p.map((q) => q.map(([x, y]) => [side * SYN.x + (x - (k.x0 + k.x1) / 2) * m, (y - (k.y0 + k.y1) / 2) * m] as P)) }; }
    // Mellomrom som er for smale til å printes, lukkes
    const hel = best ? slaSammen(best.p) : [], ord = hel.length ? aapne(flytt(flytt(hel, 0.2), -0.2), 0.5) : [];
    hoyde[i] = best ? best.s * HV : 0;
    if (best && (hoyde[i] < MINSTE_BOKSTAV || areal(aapne(hel, 0.7)) < areal(hel) * 0.9)) feil ||= `Teksten ${i ? 'til høyre' : 'til venstre'} blir for liten til å printes tydelig. Bruk færre tegn.`;
    const halv: P[] = side < 0 ? [[-60, -20], [0, -20], [0, 20], [-60, 20]] : [[0, -20], [60, -20], [60, 20], [0, 20]];
    return { tekst: tilFlater(ord), felt: tilFlater([inn(bak)], [inn(halv.map(([x, y]) => [-x, y] as P)), ...ord]) };
  });
  return { bak, felt: [deler[0].felt, deler[1].felt], tekst: [deler[0].tekst, deler[1].tekst], hoyde, feil };
}
const avr = (c: CanvasRenderingContext2D, x: number, y: number, b: number, h: number, r: number) => { c.beginPath(); c.roundRect(x - b / 2, y - h / 2, b, h, r); };
/** Dybden i mm: så langt står forsiden ut fra veggen øverst og nederst */
const DYBDE = { skra: [6.6, 15.5], flat: [6.6, 6.6] } as const, SKYV = [-0.36, -0.46]; // hvor mye hver mm ut fra veggen flytter seg i bildet
/** Tegner skiltet på veggen, sett litt fra høyre og nedenfra, så det synes om det er skrått eller flatt. plass er hvor skyveren står, fra -1 (dekker venstre) til 1 (dekker høyre). cx, cy og k: midten og punkter per mm. */
export function tegnStatusskilt(c: CanvasRenderingContext2D, p: Panel, s: Statusskilt, hex: (navn: string) => string, plass: number, cx: number, cy: number, k: number) {
  const [topp, bunn] = DYBDE[s.vinkel ?? 'skra'], dybde = (y: number) => topp + ((bunn - topp) * (y + 17)) / 34, kant = avrundet(104, 34, 8);
  const ut = ([x, y]: P, d: number): P => [cx + (x + SKYV[0] * d - (SKYV[0] * (topp + bunn)) / 4) * k, cy + (y + SKYV[1] * d - (SKYV[1] * (topp + bunn)) / 4) * k];
  const sti = (q: P[]) => { c.beginPath(); q.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); };
  // Skyggen på veggen
  c.save(); c.shadowColor = 'rgba(0,0,0,.42)'; c.shadowBlur = (bunn * 0.7 + 1) * k; c.shadowOffsetX = bunn * 0.28 * k; c.shadowOffsetY = bunn * 0.4 * k; c.fillStyle = '#5d6165'; sti(kant.map((q) => ut(q, 0))); c.fill(); c.restore();
  // Sidene, fra veggen og ut til forsiden. Lyset kommer ovenfra.
  const sider = kant.map((a, i) => { const b = kant[(i + 1) % kant.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n: P = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; return { a, b, n, mot: -(n[0] * SKYV[0] + n[1] * SKYV[1]) }; }).filter((x) => x.mot > 0).sort((x, y) => x.mot - y.mot);
  for (const { a, b, n } of sider) { const g = Math.round(118 - 34 * n[1] + 6 * n[0]); c.fillStyle = c.strokeStyle = `rgb(${g},${g + 4},${g + 8})`; c.lineWidth = 0.15 * k; sti([ut(a, 0), ut(b, 0), ut(b, dybde(b[1])), ut(a, dybde(a[1]))]); c.fill(); c.stroke(); }
  // Forsiden heller, så den øvre og nedre kanten forskyves ulikt
  const h = (bunn - topp) / 34, m = ut([0, 0], dybde(0));
  c.save(); c.transform(1, 0, SKYV[0] * h, 1 + SKYV[1] * h, m[0], m[1]); forsiden(c, p, s, hex, plass, k); c.restore();
}
function forsiden(c: CanvasRenderingContext2D, p: Panel, s: Statusskilt, hex: (navn: string) => string, plass: number, k: number) {
  const flater = (f: Flate[], farge: string) => { c.fillStyle = farge; c.beginPath(); for (const x of f) for (const q of [x.ytre, ...x.hull]) { q.forEach(([a, b], i) => (i ? c.lineTo(a, b) : c.moveTo(a, b))); c.closePath(); } c.fill('evenodd'); };
  c.save(); c.scale(k, k);
  const g = c.createLinearGradient(0, -17, 0, 17); g.addColorStop(0, '#b4b8bb'); g.addColorStop(0.5, '#7f8388'); g.addColorStop(1, '#5f6367');
  c.fillStyle = g; avr(c, 0, 0, 104, 34, 8); c.fill(); c.fillStyle = '#8d9196'; avr(c, 0, 0, 101.6, 31.6, 6.9); c.fill();
  c.save(); avr(c, 0, 0, 93.7, 25, 4); c.clip();
  p.felt.forEach((f, i) => flater(f, hex(s.bakgrunn[i]))); p.tekst.forEach((f, i) => flater(f, hex(statusblekk(s.bakgrunn[i]))));
  // Skyggen fra rammen, som ligger over panelet
  c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = 2.2 * k; c.shadowOffsetY = 1 * k; c.lineWidth = 2; c.strokeStyle = '#6d7175'; avr(c, 0, 0, 95.6, 26.9, 5); c.stroke(); c.restore();
  const x = plass * 22.85;
  c.save(); avr(c, 0, 0, 93.7, 25, 4); c.clip(); c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 1.8 * k; c.shadowOffsetX = 0.3 * k; c.fillStyle = '#4b4e52'; avr(c, x, 0, 47.4, 27.2, 3); c.fill(); c.restore(); // falsen under skyveren ligger i skygge
  c.fillStyle = '#9a9ea2'; avr(c, x, 0, 47.4, 24.4, 3.7); c.fill();
  c.fillStyle = '#8b8f94'; avr(c, x, 0, 46.6, 23.6, 3.4); c.fill();
  c.save(); c.shadowColor = 'rgba(0,0,0,.4)'; c.shadowBlur = 1.6 * k; c.shadowOffsetX = 0.8 * k; c.shadowOffsetY = 0.6 * k; const h = c.createLinearGradient(x - 2, 0, x + 2, 0); h.addColorStop(0, '#b0b4b7'); h.addColorStop(0.5, '#999da1'); h.addColorStop(1, '#74787c'); c.fillStyle = h; avr(c, x, 0, 4, 16, 2); c.fill(); c.restore();
  c.restore();
}
