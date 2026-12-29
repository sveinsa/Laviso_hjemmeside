// Lager en enkel 3D-modell av utsnittet, med ekte høyder, vann, veger og skiløyper.
import { hjorner, lengde, type Utsnitt } from '../../delt/kart';
import { flate, trekanter, type Del } from '../vis3d';
import { bykart, BYPALETT, byggDeler, hentBy, type Bydata } from './by';

/** Fargene i modellen. Rammen er svart i begge. */
export const PALETT = {
  sommer: { vann: '#2f6ea5', skog: '#557f38', myr: '#9aa77d', dyrka: '#d8c25f', fjell: '#b7ad95', tettsted: '#c98f74', park: '#86ac45', veg: '#383a37', hovedveg: '#b93a2c' },
  vinter: { vann: '#3a78ad', land: '#f3f2ee', veg: '#55585a', loype: '#d3342b' },
  ...BYPALETT,
} as const;
export const FARGENAVN: Record<string, string> = { vann: 'Vann', skog: 'Skog', myr: 'Myr', dyrka: 'Dyrka mark', fjell: 'Fjell og åpent land', tettsted: 'Tettsted', park: 'Park', veg: 'Veger', hovedveg: 'Hovedveger', land: 'Snø', loype: 'Skiløyper', bane: 'Bane', bygg: 'Bygninger', landemerke: 'Kirker og landemerker' };
export const fargenavn = (stil: string, k: string) => (k === 'land' && stil !== 'vinter' ? 'Bakken' : k === 'veg' && stil in BYPALETT ? 'Gater' : FARGENAVN[k]);
const T = 1024, G = 210, RAMME = 0.075; // bildepunkter, ruter i terrenget, rammebredde
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

const bildeFra = (src: string, signal: AbortSignal) => new Promise<HTMLImageElement>((ok, nei) => {
  const i = new Image(); i.crossOrigin = 'anonymous'; const t = setTimeout(() => nei(new Error('tid')), 12_000);
  i.onload = () => { clearTimeout(t); ok(i); }; i.onerror = () => { clearTimeout(t); nei(new Error('Kartdata svarer ikke')); }; signal.addEventListener('abort', () => { i.src = ''; nei(new Error('avbrutt')); }); i.src = src;
});
const lerret = (b: number, h = b) => { const l = document.createElement('canvas'); l.width = b; l.height = h; return [l, l.getContext('2d', { willReadFrequently: true })!] as const; };
const meter = (lat: number, lon: number) => [(lon * Math.PI) / 180 * 6378137, Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) * 6378137];

async function hoyder(u: Utsnitt, signal: AbortSignal) {
  const h = hjorner(u); let z = 7; const px = (lat: number, lon: number) => { const n = 256 * 2 ** z, f = (lat * Math.PI) / 180; return [((lon + 180) / 360) * n, ((1 - Math.log(Math.tan(f) + 1 / Math.cos(f)) / Math.PI) / 2) * n]; };
  while (z < 15 && px(h.s, h.o)[0] - px(h.s, h.v)[0] < G * 1.15) z++;
  const [x0, y0] = px(h.n, h.v), [x1, y1] = px(h.s, h.o), X = Math.floor(x0 / 256), Y = Math.floor(y0 / 256), nx = Math.floor(x1 / 256) - X + 1, ny = Math.floor(y1 / 256) - Y + 1;
  const [, c] = lerret(nx * 256, ny * 256), jobb: Promise<void>[] = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) jobb.push(bildeFra(`https://elevation-tiles-prod.s3.amazonaws.com/terrarium/${z}/${X + i}/${Y + j}.png`, signal).then((b) => { c.drawImage(b, i * 256, j * 256); }));
  await Promise.all(jobb);
  const b = nx * 256, d = c.getImageData(0, 0, b, ny * 256).data, v = (x: number, y: number) => { const i = (Math.min(ny * 256 - 1, Math.max(0, y)) * b + Math.min(b - 1, Math.max(0, x))) * 4; return Math.max(0, d[i] * 256 + d[i + 1] + d[i + 2] / 256 - 32768); };
  const ut = new Float32Array((G + 1) * (G + 1));
  for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) { const x = x0 - X * 256 + ((x1 - x0) * i) / G, y = y0 - Y * 256 + ((y1 - y0) * j) / G, a = Math.floor(x), e = Math.floor(y), fx = x - a, fy = y - e; ut[j * (G + 1) + i] = (v(a, e) * (1 - fx) + v(a + 1, e) * fx) * (1 - fy) + (v(a, e + 1) * (1 - fx) + v(a + 1, e + 1) * fx) * fy; }
  return ut;
}

/** Skiløyper fra OpenStreetMap. Svarer ikke tjenesten, brukes Kartverkets løyper. */
async function loyper(u: Utsnitt, signal: AbortSignal): Promise<[number, number][][] | null> {
  const h = hjorner(u), a = new AbortController(), t = setTimeout(() => a.abort(), 9000); signal.addEventListener('abort', () => a.abort());
  try {
    const r = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', signal: a.signal, body: new URLSearchParams({ data: `[out:json][timeout:8];way["piste:type"="nordic"](${[h.s, h.v, h.n, h.o].map((x) => x.toFixed(4)).join()});out geom qt 3000;` }) });
    if (!r.ok) return null;
    return ((await r.json()).elements ?? []).map((e: any) => (e.geometry ?? []).map((p: any) => [p.lat, p.lon]));
  } catch { return null; } finally { clearTimeout(t); }
}

async function fargekart(u: Utsnitt, signal: AbortSignal) {
  const h = hjorner(u), [vx, sy] = meter(h.s, h.v), [ox, ny] = meter(h.n, h.o), W = 768;
  const wms = (lag: string, tjeneste = 'wms.topo') => bildeFra(`https://wms.geonorge.no/skwms1/${tjeneste}?service=WMS&version=1.3.0&request=GetMap&layers=${lag}&styles=&crs=EPSG:3857&bbox=${vx},${sy},${ox},${ny}&width=${W}&height=${W}&format=image/png&transparent=true`, signal);
  const data = (b: HTMLImageElement) => { const [, c] = lerret(T); c.imageSmoothingEnabled = false; c.drawImage(b, 0, 0, T, T); return c.getImageData(0, 0, T, T).data; };
  const vinter = u.stil === 'vinter', P = vinter ? PALETT.vinter : PALETT.sommer;
  const [areal, vann, elver, veger, ski] = await Promise.all([vinter ? null : wms('kd_arealdekkeflate').then(data), wms('kd_vannflate').then(data), wms('kd_elver').then(data), wms('kd_veger').then(data), vinter ? loyper(u, signal) : null]);
  const loypebilde = vinter && !ski ? await wms('Skiloype', 'wms.friluftsruter2').then(data).catch(() => null) : null;
  const [l, c] = lerret(T), ut = c.createImageData(T, T), d = ut.data;
  // Kartverkets farger for arealdekke, og hva de blir i modellen
  const S = PALETT.sommer, klasser: [number[], string][] = [[[210, 230, 124], S.skog], [[254, 247, 163], S.dyrka], [[250, 217, 188], S.tettsted], [[247, 190, 140], S.tettsted], [[215, 215, 215], S.tettsted], [[183, 223, 246], S.myr], [[191, 226, 246], S.myr], [[155, 185, 60], S.park], [[254, 254, 230], S.dyrka], [[254, 254, 254], S.fjell]];
  const farger = new Map<number, number[]>(), sett = (i: number, f: number[]) => { d[i] = f[0]; d[i + 1] = f[1]; d[i + 2] = f[2]; };
  const land = rgb(vinter ? PALETT.vinter.land : S.fjell), V = rgb(P.vann);
  for (let i = 0; i < d.length; i += 4) {
    d[i + 3] = 255; let f = land;
    if (areal && areal[i + 3] > 127) { const k = (areal[i] << 16) | (areal[i + 1] << 8) | areal[i + 2]; f = farger.get(k)!; if (!f) { let b = 1e9; for (const [q, n] of klasser) { const a = (q[0] - areal[i]) ** 2 + (q[1] - areal[i + 1]) ** 2 + (q[2] - areal[i + 2]) ** 2; if (a < b) { b = a; f = rgb(n); } } farger.set(k, f); } }
    sett(i, vann[i + 3] > 127 && vann[i + 2] > 200 ? V : f);
  }
  // Linjene gjøres litt tykkere enn på kartet, slik de må være for å printes
  const tykk = (q: Uint8ClampedArray, r: number, f: (i: number) => number[] | null) => { for (let y = r; y < T - r; y++) for (let x = r; x < T - r; x++) { const i = (y * T + x) * 4; if (q[i + 3] < 90) continue; const g = f(i); if (!g) continue; for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) sett(((y + a) * T + x + b) * 4, g); } };
  tykk(elver, 1, () => V);
  const veg = rgb(P.veg), hoved = rgb(S.hovedveg);
  tykk(veger, 1, () => veg);
  if (!vinter) tykk(veger, 1, (i) => (veger[i] > 170 && veger[i + 1] < 110 ? hoved : null));
  c.putImageData(ut, 0, 0);
  if (vinter) {
    const L = PALETT.vinter.loype;
    if (ski) { c.strokeStyle = L; c.lineWidth = 4.2; c.lineJoin = c.lineCap = 'round'; for (const w of ski) { c.beginPath(); w.forEach(([la, lo], i) => { const [x, y] = meter(la, lo), X = ((x - vx) / (ox - vx)) * T, Y = ((ny - y) / (ny - sy)) * T; if (i) c.lineTo(X, Y); else c.moveTo(X, Y); }); c.stroke(); } }
    else if (loypebilde) { const g = c.getImageData(0, 0, T, T), q = g.data, f = rgb(L); for (let i = 0; i < q.length; i += 4) if (loypebilde[i + 3] > 90) [q[i], q[i + 1], q[i + 2]] = f; c.putImageData(g, 0, 0); }
  }
  return l;
}

/** Rammen sett ovenfra, med navn, målestokk og nord. Brukes både i velgeren og i 3D. */
export function tegnRamme(str: number, navn: string, km: number) {
  const [l, c] = lerret(str), r = (str * RAMME) / (1 + 2 * RAMME); // rammen ligger utenfor kartet
  c.fillStyle = '#171816'; c.beginPath(); c.roundRect(0, 0, str, str, r * 0.42); c.rect(r, r, str - 2 * r, str - 2 * r); c.fill('evenodd');
  c.strokeStyle = 'rgba(255,255,255,.16)'; c.lineWidth = Math.max(1, str / 700); c.strokeRect(r, r, str - 2 * r, str - 2 * r);
  c.fillStyle = '#efeee9'; c.textBaseline = 'middle'; c.textAlign = 'center';
  if (navn) { const t = navn.toUpperCase(); let s = r * 0.5; c.letterSpacing = `${s * 0.16}px`; do { c.font = `600 ${s}px "Hanken Grotesk Variable", sans-serif`; s *= 0.94; } while (c.measureText(t).width > str * 0.8); c.fillText(t, str / 2, r * 0.54); c.letterSpacing = '0px'; }
  const steg = [0.05, 0.1, 0.2, 0.25, 0.5, 1, 2, 5].find((x) => x >= km / 8) ?? 5, lb = (steg / km) * (str - 2 * r), y = str - r * 0.52, x = r * 1.35, s = r * 0.36;
  c.font = `600 ${s}px "Hanken Grotesk Variable", sans-serif`; c.textAlign = 'right'; c.fillText('0', x - s * 0.3, y); c.strokeStyle = '#efeee9'; c.lineWidth = Math.max(1, r * 0.05); c.strokeRect(x, y - s * 0.22, lb, s * 0.44); c.fillRect(x, y - s * 0.22, lb / 2, s * 0.44);
  c.textAlign = 'left'; c.fillText(lengde(steg), x + lb + s * 0.35, y);
  const nx = str - r * 1.5; c.textAlign = 'right'; c.fillText('N', nx - s * 0.2, y); c.beginPath(); c.moveTo(nx + s * 0.42, y - s * 0.5); c.lineTo(nx + s * 0.8, y + s * 0.42); c.lineTo(nx + s * 0.42, y + s * 0.2); c.lineTo(nx + s * 0.04, y + s * 0.42); c.closePath(); c.fill();
  return l;
}

export interface Terreng { h: Float32Array; farger: HTMLCanvasElement; km: number; by?: { d: Bydata; sjo: Uint8ClampedArray; stil: 'lys' | 'farger'; bygg: boolean } }
export async function hentTerreng(u: Utsnitt, signal: AbortSignal): Promise<Terreng> {
  if (u.stil === 'lys' || u.stil === 'farger') {
    const k = hjorner(u), [vx, sy] = meter(k.s, k.v), [ox, ny] = meter(k.n, k.o);
    const [h, d, vann] = await Promise.all([hoyder(u, signal), hentBy(u, signal), bildeFra(`https://wms.geonorge.no/skwms1/wms.topo?service=WMS&version=1.3.0&request=GetMap&layers=kd_vannflate,fkb_vann,vann_omrade&styles=&crs=EPSG:3857&bbox=${vx},${sy},${ox},${ny}&width=${T}&height=${T}&format=image/png&transparent=true`, signal)]);
    const [l, c] = lerret(T); c.drawImage(vann, 0, 0, T, T);
    return { h, farger: l, km: u.km, by: { d, sjo: c.getImageData(0, 0, T, T).data, stil: u.stil, bygg: !!u.bygg } };
  }
  const [h, farger] = await Promise.all([hoyder(u, signal), fargekart(u, signal)]);
  return { h, farger, km: u.km };
}
export interface Modell { deler: Del[]; /** Bygg som er store nok, og alle i utsnittet */ med?: number; alle?: number }
/** Modellen er 2 enheter bred uten ramme. mm er bredden når den er printet. */
export function terrengDeler(t: Terreng, navn: string, mm: number): Modell {
  let lav = 1e9, hoy = -1e9; for (const x of t.h) { lav = Math.min(lav, x); hoy = Math.max(hoy, x); }
  const pr = 2 / (t.km * 1000), bunn = 0.1, ov = Math.min(t.by ? 1.35 : 2.4, 0.46 / Math.max(0.02, (hoy - lav) * pr)), n = G + 1; // høydene overdrives litt, som i modellene
  const z = (i: number, j: number) => bunn + (t.h[Math.min(G, Math.max(0, j)) * n + Math.min(G, Math.max(0, i))] - lav) * pr * ov;
  const pos = new Float32Array(G * G * 18), norm = new Float32Array(G * G * 18), uv = new Float32Array(G * G * 12); let p = 0, q = 0;
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) for (const [a, b] of [[0, 1], [1, 1], [1, 0], [0, 1], [1, 0], [0, 0]]) {
    const I = i + a, J = j + b, dx = (z(I - 1, J) - z(I + 1, J)) / (4 / G), dy = (z(I, J + 1) - z(I, J - 1)) / (4 / G), l = Math.hypot(dx, dy, 1);
    pos.set([(I / G) * 2 - 1, 1 - (J / G) * 2, z(I, J)], p); norm.set([dx / l, dy / l, 1 / l], p); p += 3; uv.set([I / G, 1 - J / G], q); q += 2;
  }
  // Rammen: topp med tekst, og sider ute og inne
  const R = 1 + 2 * RAMME, topp = 0.17, v: number[][] = [], tr: number[][] = [];
  for (const [r, ut] of [[R - 0.004, 1], [1, 0]] as const) { const o = v.length; for (const [x, y] of [[-r, -r], [r, -r], [r, r], [-r, r]]) v.push([x, y, 0], [x, y, topp]); for (let i = 0; i < 4; i++) { const a = o + i * 2, b = o + ((i + 1) % 4) * 2; tr.push(...(ut ? [[a, b, b + 1], [a, b + 1, a + 1]] : [[a, b + 1, b], [a, a + 1, b + 1]])); } }
  const [s, c] = lerret(512); c.shadowColor = 'rgba(0,0,0,.7)'; c.shadowBlur = 46; c.shadowOffsetX = 12; c.shadowOffsetY = 18; c.fillRect(92, 92, 328, 328);
  let farger = t.farger, by: ReturnType<typeof byggDeler> | undefined;
  if (t.by) {
    const [l] = lerret(T); farger = l; bykart(l, t.by.d, t.by.stil, t.km, mm, t.by.sjo);
    if (t.by.bygg) by = byggDeler(t.by.d, t.by.stil, t.km, mm, (x, y) => z(Math.round(((x + 1) / 2) * G), Math.round(((1 - y) / 2) * G)), 1.35);
  }
  return { med: by?.med, alle: by?.alle, deler: [flate((2 * R * 512) / 328, (2 * R * 512) / 328, -0.004, s, true), { pos, norm, uv, tekstur: farger }, ...(by?.deler ?? []), { ...trekanter(v, tr), farge: '#1b1c1a' }, flate(2 * R, 2 * R, topp, tegnRamme(1024, navn, t.km))] };
}
