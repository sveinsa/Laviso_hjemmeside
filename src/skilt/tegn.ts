// Tegner skiltet på et lerret. Samme bilde vises i byggeren og sendes i ordrebekreftelsen.
import { flate, trekanter, type Del } from '../vis3d';
import { lagNett } from './fil3mf';
import { GLIPE } from '../../delt/fareskilt';
import { ellipse, HODE, SKRUE, type P, type Skilt } from './geometri';

const lys = (hex: string, d: number) => `rgb(${[1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) + d)))).join()})`;

/** Et skilt med farger, og eventuelt et underskilt under */
export interface Del2 { s: Skilt; f: readonly [string, string, string, string?] }
/** Luften over et skilt. Et fast underskilt står tett på skiltet over. */
const luft = (d: Del2, i: number) => (!i ? 0 : d.s.tunge ? GLIPE : 6);
export const samletHoyde = (alle: Del2[]) => alle.reduce((n, d, i) => n + d.s.h + luft(d, i), 0);
/** Hvor hvert skilt står når de henger under hverandre */
function plasser(alle: Del2[]) {
  const H = samletHoyde(alle); let y = -H / 2;
  return { b: Math.max(...alle.map((d) => d.s.b)), h: H, deler: alle.map((d, i) => { y += luft(d, i); const m = y + d.s.h / 2; y += d.s.h; return { ...d, y: m }; }) };
}
export function tegnFlere(lerret: HTMLCanvasElement, alle: Del2[], bakside = false) {
  const c = lerret.getContext('2d')!, W = lerret.width, H = lerret.height, p = plasser(alle);
  const m = Math.min(W / (p.b * 1.14), H / (p.h * 1.14), H / 62);
  c.setTransform(1, 0, 0, 1, 0, 0);
  const vegg = c.createLinearGradient(0, 0, W, H); vegg.addColorStop(0, '#d9d6cf'); vegg.addColorStop(1, '#b9b6ae');
  c.fillStyle = vegg; c.fillRect(0, 0, W, H);
  // Skyggene først, så et skilt ikke kaster skygge på det som henger fast i det
  for (const skygge of [true, false]) for (const { s, f, y } of p.deler) { c.setTransform(m, 0, 0, m, W / 2, H / 2 + y * m); tegnEtt(c, m, s, f[0], f[1], f[2], f[3], bakside, skygge); }
}
export const tegnSkilt = (lerret: HTMLCanvasElement, s: Skilt, bunn: string, farge: string, aksent: string, bakside = false) => tegnFlere(lerret, [{ s, f: [bunn, farge, aksent] }], bakside);

function tegnEtt(c: CanvasRenderingContext2D, m: number, s: Skilt, bunn: string, farge: string, aksent: string, tredje: string | undefined, bakside: boolean, bareSkygge: boolean) {
  const sti = (...p: P[][]) => { c.beginPath(); for (const q of p) { q.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); } };
  const skygge = (f: string, uskarp: number, x: number, y: number) => { c.shadowColor = f; c.shadowBlur = uskarp * m; c.shadowOffsetX = x * m; c.shadowOffsetY = y * m; };
  sti(s.plate);
  if (bareSkygge) { skygge('rgba(0,0,0,.45)', 4, 1.4, 2.4); c.fillStyle = bunn; c.fill(); skygge('transparent', 0, 0, 0); return; }
  const g = c.createLinearGradient(-s.b / 2, -s.h / 2, s.b / 2, s.h / 2); g.addColorStop(0, lys(bunn, 20)); g.addColorStop(1, lys(bunn, -12)); c.fillStyle = g; c.fill();
  c.save(); c.clip(); c.lineWidth = 1; c.strokeStyle = lys(bunn, 48); c.stroke(); c.restore();
  if (bakside && !s.bak) {
    for (const l of s.lommer) { c.fillStyle = lys(bunn, -28); c.fillRect(l.x, l.y, l.b, l.h); c.strokeStyle = lys(bunn, 60); c.lineWidth = 0.35; c.strokeRect(l.x, l.y, l.b, l.h); }
  } else {
    for (const [flater, f] of [[s.relieff, farge], [s.aksent, aksent], [s.tredje ?? [], tredje ?? farge]] as const) {
      if (!flater.length) continue;
      c.save(); if (!s.innfelt) skygge('rgba(0,0,0,.55)', 0.9, 0.5, 0.8); c.fillStyle = f;
      sti(...flater.flatMap((x) => [x.ytre, ...x.hull])); c.fill('evenodd'); c.restore();
      c.save(); c.clip('evenodd'); c.lineWidth = 0.35; c.strokeStyle = lys(f, s.innfelt ? -25 : 45); c.stroke(); c.restore();
    }
  }
  if (s.todelt) { c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = 0.35; c.beginPath(); c.moveTo(0, -s.h / 2); c.lineTo(0, s.h / 2); c.stroke(); }
  if (s.ring) { const { x, y, r } = s.ring; sti(ellipse(bakside ? -x : x, y, r, r)); c.fillStyle = '#c4c1b9'; c.fill(); c.lineWidth = 0.35; c.strokeStyle = 'rgba(0,0,0,.45)'; c.stroke(); }
  for (const h of s.hull ?? []) { sti(bakside ? h.map(([x, y]) => [-x, y] as P) : h); c.fillStyle = '#c4c1b9'; c.fill(); c.lineWidth = 0.35; c.strokeStyle = 'rgba(0,0,0,.45)'; c.stroke(); }
  for (const [x, y] of s.skruer) {
    if (!bakside) { sti(ellipse(x, y, HODE, HODE)); const k = c.createLinearGradient(x - HODE, y - HODE, x + HODE, y + HODE); k.addColorStop(0, lys(bunn, -45)); k.addColorStop(1, lys(bunn, 40)); c.fillStyle = k; c.fill(); }
    sti(ellipse(x, y, SKRUE, SKRUE)); c.fillStyle = '#8b887f'; c.fill(); c.lineWidth = 0.2; c.strokeStyle = 'rgba(0,0,0,.5)'; c.stroke();
  }
}

/** Deler til 3D-visningen: veggen med skygge, platen, teksten og aksenten */
export const skiltDeler = (s: Skilt, bunn: string, farge: string, aksent: string) => flereDeler([{ s, f: [bunn, farge, aksent] }]);
export function flereDeler(alle: Del2[]): Del[] {
  const p = plasser(alle), k = document.createElement('canvas'), m = 3; k.width = (p.b + 60) * m; k.height = (p.h + 60) * m;
  const c = k.getContext('2d')!; c.translate(k.width / 2, k.height / 2); c.scale(m, m); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 9 * m; c.shadowOffsetX = 4 * m; c.shadowOffsetY = 6 * m; c.fillStyle = '#000';
  const ut: Del[] = [];
  for (const { s, f, y } of p.deler) {
    c.beginPath(); s.plate.forEach(([x, z], i) => (i ? c.lineTo(x, z + y) : c.moveTo(x, z + y))); c.closePath(); c.fill();
    const n = lagNett(s); [n.plate, n.tekst, n.aksent, n.tredje].forEach((q, i) => { if (q.t.length) ut.push({ ...trekanter(q.v.map(([a, b, d]) => [a, b - y, d]), q.t), farge: f[i] }); });
    if (s.todelt) { const z = (s.tykk ?? 3) + 0.03, w = 0.2, q = s.h / 2; ut.push({ ...trekanter([[-w, -q - y, z], [w, -q - y, z], [w, q - y, z], [-w, q - y, z]], [[0, 1, 2], [0, 2, 3]]), farge: '#55574f' }); }
  }
  return [flate(p.b + 60, p.h + 60, -0.4, k, true), ...ut];
}
