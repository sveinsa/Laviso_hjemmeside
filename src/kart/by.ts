// Enkel 3D-visning av en by: bygninger, gater, vann og parker. Bygg som er for små til å printes, tas ikke med.
import ClipperLib from 'clipper-lib';
import earcut from 'earcut';
import { dreid, hjorner, type Utsnitt } from '../../delt/kart';
import { trekanter, type Del } from '../vis3d';
import { overpass } from './osm';
import { lagTak, type Hoydebilde } from './tak';

export const BYPALETT = {
  lys: { land: '#efeeea', vann: '#3a78ad', veg: '#8b8f91', bygg: '#8b8f91' },
  farger: { land: '#cdbd98', park: '#557f38', vann: '#2f6ea5', veg: '#1e1f1e', bygg: '#f0ede5', landemerke: '#1e1f1e' },
} as const;
/** Minste bredde i mm på modellen med en 0,4 mm dyse: to strenger ved siden av hverandre */
export const MINSTE_BYGG = 0.8, MINSTE_VEG = 0.8;

type P = [number, number]; // meter fra midten av utsnittet, x øst og y nord
interface Bygg { ytre: P[][]; hull: P[][]; h: number; landemerke: boolean }
export interface Bydata { bygg: Bygg[]; veger: { p: P[]; b: number }[]; park: { ytre: P[][]; hull: P[][] }[]; vann: { ytre: P[][]; hull: P[][] }[] }

const VEGBREDDE: Record<string, number> = { motorway: 14, trunk: 12, primary: 11, secondary: 9, tertiary: 8, unclassified: 6, residential: 6, living_street: 5, pedestrian: 5, service: 4, motorway_link: 7, trunk_link: 7, primary_link: 6, secondary_link: 6, tertiary_link: 6 };
const HOYDE: Record<string, number> = { garage: 3, garages: 3, shed: 3, hut: 3, roof: 4, house: 7, detached: 7, semidetached_house: 7, terrace: 7, cabin: 5, church: 17, cathedral: 26, chapel: 10, apartments: 14, industrial: 9, warehouse: 9, retail: 8, office: 15, hotel: 18, tower: 25 };
const hoyde = (t: Record<string, string>) => {
  const h = parseFloat(String(t.height ?? '').replace(',', '.')); if (h > 1.5 && h < 250) return h;
  const e = parseFloat(t['building:levels'] ?? ''); if (e > 0 && e < 60) return e * 3.1 + 1.5;
  return HOYDE[t.building] ?? 9;
};
/** Setter sammen bitene i en relasjon til hele ringer */
function ringer(deler: P[][]): P[][] {
  const lik = (a: P, b: P) => Math.abs(a[0] - b[0]) < 0.01 && Math.abs(a[1] - b[1]) < 0.01, rest = deler.filter((d) => d.length > 1).map((d) => [...d]), ut: P[][] = [];
  while (rest.length) {
    const r = rest.pop()!;
    for (let funn = true; funn && !lik(r[0], r[r.length - 1]);) {
      funn = false;
      for (let i = 0; i < rest.length; i++) { const d = rest[i], s = r[r.length - 1]; if (lik(d[0], s)) r.push(...d.slice(1)); else if (lik(d[d.length - 1], s)) r.push(...d.reverse().slice(1)); else continue; rest.splice(i, 1); funn = true; break; }
    }
    if (r.length > 3 && lik(r[0], r[r.length - 1])) ut.push(r.slice(0, -1));
  }
  return ut;
}

let sist: { n: string; d: Bydata } | undefined;
export async function hentBy(u: Utsnitt, signal: AbortSignal, tett = 1): Promise<Bydata> {
  const h = hjorner(u), n = [h.s, h.v, h.n, h.o].map((x) => x.toFixed(5)).join();
  if (sist?.n === n) return sist.d;
  const felt = ['way["building"]', 'relation["building"]["type"="multipolygon"]', `way["highway"~"^(${Object.keys(VEGBREDDE).join('|')})$"]`, 'way["railway"~"^(rail|tram|light_rail)$"]', 'way["natural"="water"]', 'relation["natural"="water"]', 'way["leisure"~"^(park|garden|pitch)$"]', 'relation["leisure"="park"]', 'way["landuse"~"^(grass|forest|cemetery|recreation_ground)$"]', 'way["natural"="wood"]'];
  const svar = await overpass(`[out:json][timeout:18];(${felt.map((f) => `${f}(${n});`).join('')});out geom qt ${Math.round(14000 * tett * tett)};`, signal);
  const my = 111_320, mx = my * Math.cos((u.lat * Math.PI) / 180), pkt = (g: any[]): P[] => (g ?? []).filter(Boolean).map((p) => [(p.lon - u.lon) * mx, (p.lat - u.lat) * my]);
  const d: Bydata = { bygg: [], veger: [], park: [], vann: [] };
  for (const e of svar) {
    const g = e.tags ?? {};
    if (g.highway || g.railway) { if (g.tunnel === 'yes' || g.tunnel === 'building_passage' || g.area === 'yes') continue; d.veger.push({ p: pkt(e.geometry), b: g.railway ? 4 : VEGBREDDE[g.highway] ?? 5 }); continue; }
    const ytre = e.type === 'relation' ? ringer((e.members ?? []).filter((m: any) => m.role !== 'inner' && m.geometry).map((m: any) => pkt(m.geometry))) : ringer([pkt(e.geometry)]);
    const hull = e.type === 'relation' ? ringer((e.members ?? []).filter((m: any) => m.role === 'inner' && m.geometry).map((m: any) => pkt(m.geometry))) : [];
    if (!ytre.length) continue;
    if (g.building) { if (g.building !== 'no' && g.location !== 'underground') d.bygg.push({ ytre, hull, h: hoyde(g), landemerke: /^(church|cathedral|chapel|castle)$/.test(g.building) || !!g.historic || g.tourism === 'museum' }); }
    else (g.natural === 'water' ? d.vann : d.park).push({ ytre, hull });
  }
  sist = { n, d };
  return d;
}

/** Byen dreid, så opp på modellen er rett opp i dataene også */
export function dreiBy(d: Bydata, rot: number): Bydata {
  const v = dreid(-rot), p = (r: P[]) => r.map(([x, y]) => v(x, y)), f = <F extends { ytre: P[][]; hull: P[][] }>(a: F[]) => a.map((q) => ({ ...q, ytre: q.ytre.map(p), hull: q.hull.map(p) }));
  return { bygg: f(d.bygg), veger: d.veger.map((q) => ({ ...q, p: p(q.p) })), park: f(d.park), vann: f(d.vann) };
}
/** Kartet som males på terrenget. mm er lengste side på modellen. */
export function bykart(l: HTMLCanvasElement, d: Bydata, stil: 'lys' | 'farger', km: number, mm: number, sjo: Uint8ClampedArray) {
  const W = l.width, H = l.height, T = Math.max(W, H), c = l.getContext('2d')!, m = T / (km * 1000), P = BYPALETT[stil], x = (p: P) => W / 2 + p[0] * m, y = (p: P) => H / 2 - p[1] * m;
  c.fillStyle = P.land; c.fillRect(0, 0, W, H);
  const flater = (f: { ytre: P[][]; hull: P[][] }[], farge: string) => { c.fillStyle = farge; for (const s of f) { c.beginPath(); for (const r of [...s.ytre, ...s.hull]) { r.forEach((p, i) => (i ? c.lineTo(x(p), y(p)) : c.moveTo(x(p), y(p)))); c.closePath(); } c.fill('evenodd'); } };
  if ('park' in P) flater(d.park, P.park);
  flater(d.vann, P.vann);
  // Sjø og elver fra Kartverket
  const b = c.getImageData(0, 0, W, H), q = b.data, V = [1, 3, 5].map((i) => parseInt(P.vann.slice(i, i + 2), 16));
  for (let i = 0; i < q.length; i += 4) if (sjo[i + 3] > 127 && sjo[i + 2] > 200) [q[i], q[i + 1], q[i + 2]] = V;
  c.putImageData(b, 0, 0);
  c.lineJoin = c.lineCap = 'round';
  for (const v of d.veger) {
    c.strokeStyle = P.veg; c.lineWidth = Math.max(v.b * m, (MINSTE_VEG * T) / mm);
    c.beginPath(); v.p.forEach((p, i) => (i ? c.lineTo(x(p), y(p)) : c.moveTo(x(p), y(p)))); c.stroke();
  }
}

/** Bygningene som 3D-deler. Lengste side er 2 enheter, og z gir høyden på terrenget. */
export function byggDeler(d: Bydata, stil: 'lys' | 'farger', km: number, mm: number, z: (x: number, y: number) => number, opp: number, kanten: P[], hoyder?: Hoydebilde | null): { deler: Del[]; med: number; alle: number; tak: boolean } {
  const S = 1000, k = mm / (km * 1000), kant = mm / 2, P = BYPALETT[stil]; // k: mm på modellen per meter
  const inn = (r: P[]) => r.map(([a, b]) => ({ X: Math.round(a * k * S), Y: Math.round(b * k * S) })), ramme = kanten.map(([a, b]) => ({ X: Math.round(a * kant * S), Y: Math.round(b * kant * S) }));
  const flytt = (p: any[], v: number) => { const o = new ClipperLib.ClipperOffset(2, 20), r: any[] = []; o.AddPaths(p, ClipperLib.JoinType.jtMiter, ClipperLib.EndType.etClosedPolygon); o.Execute(r, v * S); return r; };
  const eo = ClipperLib.PolyFillType.pftEvenOdd, nett = { vanlig: { v: [] as number[][], t: [] as number[][] }, landemerke: { v: [] as number[][], t: [] as number[][] } };
  let med = 0, alle = 0, medTak = 0;
  const tak = hoyder && lagTak(hoyder, d.bygg);
  for (const b of d.bygg) {
    // Klipp mot rammen
    const c = new ClipperLib.Clipper(), r: any[] = [];
    c.AddPaths([...b.ytre, ...b.hull].map(inn), ClipperLib.PolyType.ptSubject, true); c.AddPath(ramme, ClipperLib.PolyType.ptClip, true);
    c.Execute(ClipperLib.ClipType.ctIntersection, r, eo, eo);
    if (!r.length) continue;
    alle++;
    // Smale deler forsvinner når omrisset krympes og utvides igjen. Blir ingenting igjen, er bygget for lite.
    const krympet = flytt(r, -MINSTE_BYGG / 2); if (!krympet.length) continue;
    const tre = new ClipperLib.PolyTree(), u = new ClipperLib.Clipper(); u.AddPaths(flytt(krympet, MINSTE_BYGG / 2), ClipperLib.PolyType.ptSubject, true); u.Execute(ClipperLib.ClipType.ctUnion, tre, eo, eo);
    med++;
    const n = b.landemerke ? nett.landemerke : nett.vanlig, f = 2 / mm / S;
    for (const e of ClipperLib.JS.PolyTreeToExPolygons(tre)) {
      const ri: number[][][] = [e.outer, ...e.holes].map((p: any[]) => p.map((q) => [q.X * f, q.Y * f])); if (ri[0].length < 3) continue;
      const [sx, sy] = ri[0].reduce((s, p) => [s[0] + p[0] / ri[0].length, s[1] + p[1] / ri[0].length], [0, 0]), bunn = z(sx, sy), M = km * 500; // M: meter per enhet
      const maalt = tak?.(ri[0].map(([x, y]) => [x * M, y * M] as P)) ?? null, hoyde = (x: number, y: number) => (maalt ? maalt(x * M, y * M) : b.h);
      if (maalt) medTak++;
      const start: number[] = []; let ant = ri[0].length; for (const h of ri.slice(1)) { start.push(ant); ant += h.length; }
      const pkt = ri.flat().map(([x, y]) => [x, y, hoyde(x, y)]), id = (i: number, j: number) => (i < j ? i * 1e6 + j : j * 1e6 + i), kantlinjer = new Set<number>();
      let nr = 0; for (const p of ri) { p.forEach((_, i) => kantlinjer.add(id(nr + i, nr + ((i + 1) % p.length)))); nr += p.length; }
      const t = earcut(pkt.flatMap((p) => [p[0], p[1]]), start); let tre3: number[][] = [];
      for (let i = 0; i < t.length; i += 3) { const [A, B, C] = [pkt[t[i]], pkt[t[i + 1]], pkt[t[i + 2]]]; tre3.push((B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]) > 0 ? [t[i], t[i + 1], t[i + 2]] : [t[i], t[i + 2], t[i + 1]]); }
      // Trekantene deles til de følger taket. Hver kant vurderes for seg, så naboene deler likt.
      for (let runde = 0; maalt && runde < 7; runde++) {
        const midt = new Map<number, number>(); let delt = false;
        const del = (i: number, j: number) => {
          const n = id(i, j), kjent = midt.get(n); if (kjent !== undefined) return kjent;
          const A = pkt[i], B = pkt[j], lang = Math.hypot(A[0] - B[0], A[1] - B[1]) * M; let feil = 0;
          if (lang > 2.4) for (const s of [0.25, 0.5, 0.75]) feil = Math.max(feil, Math.abs(hoyde(A[0] + (B[0] - A[0]) * s, A[1] + (B[1] - A[1]) * s) - A[2] - (B[2] - A[2]) * s));
          if (lang <= 2.4 || (lang < 12 && feil < Math.max(0.45, 0.12 / k))) { midt.set(n, -1); return -1; }
          const x = (A[0] + B[0]) / 2, y = (A[1] + B[1]) / 2, m = pkt.push([x, y, hoyde(x, y)]) - 1; midt.set(n, m); delt = true;
          if (kantlinjer.delete(n)) { kantlinjer.add(id(i, m)); kantlinjer.add(id(m, j)); }
          return m;
        };
        const nye: number[][] = [];
        for (const [a, b, c] of tre3) {
          const [p, q, r] = [del(a, b), del(b, c), del(c, a)], antall = +(p >= 0) + +(q >= 0) + +(r >= 0);
          if (!antall) nye.push([a, b, c]);
          else if (antall === 3) nye.push([a, p, r], [p, b, q], [r, q, c], [p, q, r]);
          else if (antall === 1) nye.push(...(p >= 0 ? [[a, p, c], [p, b, c]] : q >= 0 ? [[b, q, a], [q, c, a]] : [[c, r, b], [r, a, b]]));
          else nye.push(...(r < 0 ? [[p, b, q], [a, p, q], [a, q, c]] : p < 0 ? [[q, c, r], [b, q, r], [b, r, a]] : [[r, a, p], [c, r, p], [c, p, b]]));
        }
        tre3 = nye; if (!delt) break;
      }
      const topp = (h: number) => bunn + Math.max((h * 2 * opp) / (km * 1000), (0.6 * 2) / mm), o = n.v.length; for (const p of pkt) n.v.push([p[0], p[1], topp(p[2])], [p[0], p[1], bunn - 0.03]);
      for (const [a, b, c] of tre3) { n.t.push([o + a * 2, o + b * 2, o + c * 2]); for (const [i, j] of [[a, b], [b, c], [c, a]]) if (kantlinjer.has(id(i, j))) n.t.push([o + i * 2 + 1, o + j * 2 + 1, o + j * 2], [o + i * 2 + 1, o + j * 2, o + i * 2]); }
    }
  }
  const deler: Del[] = [];
  if (nett.vanlig.t.length) deler.push({ ...trekanter(nett.vanlig.v, nett.vanlig.t), farge: P.bygg });
  if (nett.landemerke.t.length) deler.push({ ...trekanter(nett.landemerke.v, nett.landemerke.t), farge: 'landemerke' in P ? P.landemerke : P.bygg });
  return { deler, med, alle, tak: medTak > med / 2 };
}
