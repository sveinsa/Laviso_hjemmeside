// Gjør kundens bilde om til et omriss i én farge. Alt skjer i nettleseren, og selve bildet sendes ikke.
import { MAKS_PUNKTER } from '../../delt/skilt';

export interface Raster { b: number; h: number; v: Float32Array; terskel: number; skisse: boolean }

/** skisse: et bilde av en tegning på ark. Skygger og ujevnt lys fjernes, og bare streken blir igjen. */
export async function lesBilde(fil: File, skisse = false): Promise<Raster> {
  if (fil.size > 25_000_000) throw new Error('Bildet er for stort. Velg et på under 25 MB.');
  const url = URL.createObjectURL(fil);
  try {
    const img = new Image(); img.src = url;
    await img.decode().catch(() => { throw new Error('Bildet kunne ikke åpnes. Bruk JPG, PNG eller SVG.'); });
    const bb = img.naturalWidth || 300, hh = img.naturalHeight || 300, s = (skisse ? 380 : 236) / Math.max(bb, hh), b = Math.max(8, Math.round(bb * s)) + 8, h = Math.max(8, Math.round(hh * s)) + 8;
    const k = Object.assign(document.createElement('canvas'), { width: b, height: h }), c = k.getContext('2d', { willReadFrequently: true })!;
    c.imageSmoothingQuality = 'high'; c.drawImage(img, 4, 4, b - 8, h - 8);
    const d = c.getImageData(0, 0, b, h).data, v = new Float32Array(b * h);
    if (skisse) return { b, h, ...finnStrek(d, b, h), skisse };
    let klar = 0; for (let i = 0; i < b * h; i++) if (d[i * 4 + 3] < 128) klar++;
    const gjennom = klar > (b * h - (b - 8) * (h - 8)) + 0.03 * b * h; // bildet har gjennomsiktig bakgrunn
    for (let i = 0; i < b * h; i++) {
      const a = d[i * 4 + 3] / 255, l = (0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2]) / 255;
      v[i] = gjennom ? a : a * (1 - l); // 1 er motiv, 0 er bakgrunn
    }
    // Otsus metode finner skillet mellom motiv og bakgrunn
    const hist = new Array(64).fill(0); for (const x of v) hist[Math.min(63, Math.floor(x * 64))]++;
    let sum = 0, w = 0, sumB = 0, best = -1, terskel = 0.5; hist.forEach((n, i) => { sum += i * n; });
    for (let i = 0; i < 63; i++) { w += hist[i]; sumB += i * hist[i]; const f = v.length - w; if (!w || !f) continue; const x = w * f * (sumB / w - (sum - sumB) / f) ** 2; if (x > best) { best = x; terskel = (i + 1) / 64; } }
    return { b, h, v: glatt(v, b, h), terskel: Math.min(0.92, Math.max(0.08, terskel)), skisse };
  } finally { URL.revokeObjectURL(url); }
}
/** Finner blyant- eller tusjstreken på et ark, selv om lyset er ujevnt */
function finnStrek(d: Uint8ClampedArray, b: number, h: number) {
  const l = new Float32Array(b * h).fill(1);
  for (let y = 4; y < h - 4; y++) for (let x = 4; x < b - 4; x++) { const i = (y * b + x) * 4; l[y * b + x] = (0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]) / 255; }
  // Arket rundt streken: lyseste punkt i nærheten, glattet ut
  const ru = 8, bb = Math.ceil(b / ru), hh = Math.ceil(h / ru), grov = new Float32Array(bb * hh);
  for (let y = 0; y < hh; y++) for (let x = 0; x < bb; x++) { const v: number[] = []; for (let j = y * ru; j < Math.min(h - 4, (y + 1) * ru); j++) for (let i = x * ru; i < Math.min(b - 4, (x + 1) * ru); i++) if (i > 3 && j > 3) v.push(l[j * b + i]); v.sort((p, q) => p - q); grov[y * bb + x] = v[Math.floor(v.length * 0.85)] ?? 1; }
  const ark = new Float32Array(bb * hh);
  for (let y = 0; y < hh; y++) for (let x = 0; x < bb; x++) { let m = 0, s = 0, n = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= bb || Y >= hh) continue; const g = grov[Y * bb + X]; m = Math.max(m, g); s += g; n++; } ark[y * bb + x] = 0.55 * m + (0.45 * s) / n; }
  let v = new Float32Array(b * h);
  for (let y = 4; y < h - 4; y++) for (let x = 4; x < b - 4; x++) {
    const X = Math.min(bb - 1.001, Math.max(0, x / ru - 0.5)), Y = Math.min(hh - 1.001, Math.max(0, y / ru - 0.5)), i = Math.floor(X), j = Math.floor(Y), fx = X - i, fy = Y - j, g = (p: number, q: number) => ark[Math.min(hh - 1, q) * bb + Math.min(bb - 1, p)];
    const a = (g(i, j) * (1 - fx) + g(i + 1, j) * fx) * (1 - fy) + (g(i, j + 1) * (1 - fx) + g(i + 1, j + 1) * fx) * fy;
    v[y * b + x] = Math.max(0, 1 - l[y * b + x] / Math.max(0.12, a));
  }
  v = glatt(v, b, h) as Float32Array<ArrayBuffer>;
  const sortert = Float32Array.from(v).sort(), topp = Math.max(0.12, sortert[Math.floor(sortert.length * 0.985)]);
  for (let i = 0; i < v.length; i++) v[i] = Math.min(1, v[i] / topp);
  // Bordkanten rundt arket henger sammen med kanten av bildet, og fjernes
  const ko: number[] = [], sett = new Uint8Array(b * h); for (let x = 4; x < b - 4; x++) ko.push(5 * b + x, (h - 6) * b + x); for (let y = 4; y < h - 4; y++) ko.push(y * b + 5, y * b + b - 6);
  while (ko.length) { const i = ko.pop()!; if (sett[i] || v[i] < 0.42) continue; sett[i] = 1; const x = i % b, y = (i / b) | 0; if (x > 4) ko.push(i - 1); if (x < b - 5) ko.push(i + 1); if (y > 4) ko.push(i - b); if (y < h - 5) ko.push(i + b); }
  for (let i = 0; i < v.length; i++) if (sett[i]) v[i] = 0;
  return { v, terskel: 0.42 };
}
/** Gjør streken tykkere, så den tåler å printes */
function tykk(v: Float32Array, b: number, h: number, n: number) {
  for (let r = 0; r < n; r++) { const u = new Float32Array(v); for (let y = 1; y < h - 1; y++) for (let x = 1; x < b - 1; x++) { const i = y * b + x; u[i] = r % 2 ? Math.max(v[i], v[i - 1], v[i + 1], v[i - b], v[i + b]) : Math.max(v[i], v[i - 1], v[i + 1], v[i - b], v[i + b], v[i - b - 1], v[i - b + 1], v[i + b - 1], v[i + b + 1]); } v = u; }
  return n ? glatt(v, b, h) : v;
}
function glatt(v: Float32Array, b: number, h: number) {
  for (const [dx, dy] of [[1, 0], [0, 1]]) {
    const u = new Float32Array(v.length), k = [0.06, 0.24, 0.4, 0.24, 0.06];
    for (let y = 0; y < h; y++) for (let x = 0; x < b; x++) { let s = 0; k.forEach((w, i) => { const X = Math.min(b - 1, Math.max(0, x + dx * (i - 2))), Y = Math.min(h - 1, Math.max(0, y + dy * (i - 2))); s += w * v[Y * b + X]; }); u[y * b + x] = s; }
    v = u;
  }
  return v;
}

type P = [number, number];
const forenkle = (p: P[], e: number): P[] => {
  if (p.length < 4) return p;
  const behold = new Uint8Array(p.length); behold[0] = behold[p.length - 1] = 1;
  const stabel = [[0, p.length - 1]];
  while (stabel.length) {
    const [a, b] = stabel.pop()!, [x, y] = p[a], dx = p[b][0] - x, dy = p[b][1] - y, l = Math.hypot(dx, dy); let m = 0, mi = 0;
    for (let i = a + 1; i < b; i++) { const d = l < 1e-6 ? Math.hypot(p[i][0] - x, p[i][1] - y) : Math.abs(dy * (p[i][0] - x) - dx * (p[i][1] - y)) / l; if (d > m) { m = d; mi = i; } }
    if (m > e) { behold[mi] = 1; stabel.push([a, mi], [mi, b]); }
  }
  return p.filter((_, i) => behold[i]);
};

/** Følger kanten av motivet (marching squares) */
export function finnOmriss(r: Raster, terskel: number, snu: boolean, tykkelse = 0): number[][] {
  const { b, h } = r, v = r.skisse ? tykk(r.v, b, h, tykkelse) : r.v, n = b + 2, m = h + 2, f = (i: number, j: number) => {
    if (i < 1 || j < 1 || i > b || j > h) return -1;
    const x = i - 1, y = j - 1; if (x < 3 || y < 3 || x > b - 4 || y > h - 4) return -1; // egen ramme gir alltid lukkede linjer
    const d = v[y * b + x] - terskel; return (snu ? -d : d) || 1e-6;
  };
  const pos = new Map<number, P>(), nabo = new Map<number, number[]>();
  const kobl = (p: number, q: number) => { for (const [a, c] of [[p, q], [q, p]]) { const l = nabo.get(a); if (l) l.push(c); else nabo.set(a, [c]); } };
  for (let j = 0; j < m - 1; j++) for (let i = 0; i < n - 1; i++) {
    const a = f(i, j), c = f(i + 1, j), d = f(i + 1, j + 1), e = f(i, j + 1), o = j * n + i, k: number[] = [];
    const kryss = (v1: number, v2: number, id: number, x: number, y: number, dx: number, dy: number) => { if (v1 > 0 === v2 > 0) return; const t = Math.min(0.98, Math.max(0.02, v1 / (v1 - v2))); pos.set(id, [x + dx * t, y + dy * t]); k.push(id); };
    kryss(a, c, o * 2, i, j, 1, 0); kryss(c, d, (o + 1) * 2 + 1, i + 1, j, 0, 1); kryss(e, d, (o + n) * 2, i, j + 1, 1, 0); kryss(a, e, o * 2 + 1, i, j, 0, 1);
    if (k.length === 2) kobl(k[0], k[1]); else if (k.length === 4) { kobl(k[0], k[1]); kobl(k[2], k[3]); }
  }
  const sett = new Set<number>(), linjer: P[][] = [];
  for (const id of nabo.keys()) {
    if (sett.has(id)) continue;
    const l: P[] = []; let na: number | undefined = id;
    while (na !== undefined && !sett.has(na)) { sett.add(na); l.push(pos.get(na)!); na = nabo.get(na)!.find((x) => !sett.has(x)); }
    let ar = 0; l.forEach(([x, y], i) => { const q = l[(i + 1) % l.length]; ar += x * q[1] - q[0] * y; });
    if (l.length > 5 && Math.abs(ar) / 2 > (r.skisse ? 45 : 14)) linjer.push(l);
  }
  if (!linjer.length) throw new Error(r.skisse ? 'Fant ingen tegning. Bruk tykk, mørk tusj på hvitt ark, og ta bildet rett ovenfra i godt lys.' : 'Fant ikke noe motiv. Flytt på skyveren, eller prøv et bilde med tydeligere kontrast.');
  const s = 1000 / Math.max(n, m);
  for (const e of [0.35, 0.6, 1, 1.6, 2.4]) {
    const ut = linjer.map((l) => forenkle([...l, l[0]], e).slice(0, -1)).filter((l) => l.length > 2).map((l) => l.flatMap(([x, y]) => [Math.round(x * s), Math.round(y * s)]));
    if (ut.reduce((a, l) => a + l.length / 2, 0) <= MAKS_PUNKTER) return ut;
  }
  throw new Error('Bildet har for mange detaljer. Logoer, silhuetter og enkle tegninger fungerer best.');
}
