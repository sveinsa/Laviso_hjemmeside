// Panelet i statusskiltet: hvit bakplate, to fargefelt og teksten i flukt med dem. Målene er de samme som i det ferdige skiltet,
// så panelet passer rett i bunnen, og de grå delene er uendret.
import { STATUSLINJER, type Statusskilt } from '../../delt/status';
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
