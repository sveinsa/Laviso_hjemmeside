// Takflater fra Kartverkets laserskanning (nasjonal overflatemodell, én høyde per meter).
import { halv, hjorner, type Utsnitt } from '../../delt/kart';

type P = [number, number]; // meter fra midten av utsnittet, x øst og y nord
export interface Hoydebilde { a: Float32Array; W: number; H: number; /** Bredde og høyde i meter */ bm: number; hm: number }

let sist: { n: string; d: Hoydebilde } | undefined;
/** Gir null når tjenesten ikke svarer. Da tegnes byggene med flate tak. */
export async function hentTak(u: Utsnitt, signal: AbortSignal): Promise<Hoydebilde | null> {
  const h = hjorner(u), [hx, hy] = halv(u), lang = Math.round(Math.min(1100, u.km * 1000)), W = Math.round(lang * hx), H = Math.round(lang * hy);
  // Mercator er vinkelrett, så utsnittet får samme form som bildet. I grader ville tjenesten ha utvidet det.
  const merk = (lat: number, lon: number) => [(lon * Math.PI) / 180, Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))].map((x) => (x * 6378137).toFixed(2));
  const n = [...merk(h.s, h.v), ...merk(h.n, h.o)].join(); if (sist?.n === n) return sist.d;
  const a = new AbortController(), t = setTimeout(() => a.abort(), 15_000); signal.addEventListener('abort', () => a.abort());
  try {
    const r = await fetch(`https://hoydedata.no/arcgis/rest/services/NHM_DOM_25833/ImageServer/exportImage?bbox=${n}&bboxSR=3857&imageSR=3857&size=${W},${H}&format=bsq&pixelType=F32&interpolation=RSP_NearestNeighbor&f=image`, { signal: a.signal });
    const b = r.ok ? await r.arrayBuffer() : null; if (!b || b.byteLength < W * H * 4) return null;
    const d = { a: new Float32Array(b, 0, W * H), W, H, bm: u.km * 1000 * hx, hm: u.km * 1000 * hy };
    sist = { n, d }; return d;
  } catch { return null; } finally { clearTimeout(t); }
}

const ok = (x: number) => x > -50 && x < 2600;
/** Gir takhøyden over bakken i et punkt, regnet fra laserdataene inne i byggene. */
export function lagTak(o: Hoydebilde, bygg: { ytre: P[][]; hull: P[][] }[]) {
  const { a, W, H, bm, hm } = o, m = W / bm, X = (x: number) => (x / bm + 0.5) * W, Y = (y: number) => (0.5 - y / hm) * H;
  // Bare punkter godt innenfor veggene teller, ellers blandes bakken inn i taket
  const l = document.createElement('canvas'); l.width = W; l.height = H; const c = l.getContext('2d', { willReadFrequently: true })!;
  const tegn = (b: { ytre: P[][]; hull: P[][] }) => { c.beginPath(); for (const r of [...b.ytre, ...b.hull]) { r.forEach(([x, y], i) => (i ? c.lineTo(X(x), Y(y)) : c.moveTo(X(x), Y(y)))); c.closePath(); } };
  for (const b of bygg) { tegn(b); c.fill('evenodd'); }
  c.globalCompositeOperation = 'destination-out'; c.lineWidth = Math.max(1, 1.6 * m); for (const b of bygg) { tegn(b); c.stroke(); }
  const q = c.getImageData(0, 0, W, H).data; let t = new Float32Array(W * H).fill(NaN);
  // Medianen av naboene fjerner piper, antenner og enkeltmålinger
  const nab: number[] = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; if (q[i * 4 + 3] < 128 || !ok(a[i])) continue;
    nab.length = 0; for (let v = Math.max(0, y - 1); v <= Math.min(H - 1, y + 1); v++) for (let u = Math.max(0, x - 1); u <= Math.min(W - 1, x + 1); u++) { const j = v * W + u; if (q[j * 4 + 3] >= 128 && ok(a[j])) nab.push(a[j]); }
    nab.sort((p, r) => p - r); t[i] = nab[nab.length >> 1];
  }
  // Taket føres ut til veggene
  for (let k = 0; k < Math.ceil(2.5 * m) + 1; k++) {
    const ny = t.slice();
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (t[i] === t[i]) continue; let s = 0, g = 0; for (const j of [i - 1, i + 1, i - W, i + W]) if (t[j] === t[j]) { s += t[j]; g++; } if (g) ny[i] = s / g; }
    t = ny;
  }
  const hent = (x: number, y: number) => {
    const u = X(x) - 0.5, v = Y(y) - 0.5, i = Math.floor(u), j = Math.floor(v), p = u - i, r = v - j; let s = 0, g = 0;
    for (const [di, dj, w] of [[0, 0, (1 - p) * (1 - r)], [1, 0, p * (1 - r)], [0, 1, (1 - p) * r], [1, 1, p * r]]) { const I = Math.min(W - 2, Math.max(1, i + di)), J = Math.min(H - 2, Math.max(1, j + dj)), z = t[J * W + I]; if (z === z) { s += z * (w + 1e-6); g += w + 1e-6; } }
    return g ? s / g : NaN;
  };
  /** Bakken er de laveste målingene rundt bygget */
  return (r: P[]): ((x: number, y: number) => number) | null => {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y] of r) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const i0 = Math.max(0, Math.floor(X(x0 - 5))), i1 = Math.min(W - 1, Math.ceil(X(x1 + 5))), j0 = Math.max(0, Math.floor(Y(y1 + 5))), j1 = Math.min(H - 1, Math.ceil(Y(y0 - 5))), hopp = Math.max(1, Math.floor(Math.sqrt(((i1 - i0) * (j1 - j0)) / 2000))), alle: number[] = [];
    for (let j = j0; j <= j1; j += hopp) for (let i = i0; i <= i1; i += hopp) { const z = a[j * W + i]; if (ok(z)) alle.push(z); }
    if (alle.length < 12) return null;
    alle.sort((p, s) => p - s); const bakke = alle[Math.floor(alle.length * 0.06)], h = r.map(([x, y]) => hent(x, y) - bakke).filter((x) => x === x).sort((p, s) => p - s);
    // Under 2 meter: bygget er revet eller bygd etter skanningen
    if (h.length < r.length * 0.7 || h[h.length >> 1] < 2) return null;
    const midt = h[h.length >> 1]; return (x, y) => { const z = hent(x, y) - bakke; return z === z ? Math.max(1.5, z) : midt; };
  };
}
