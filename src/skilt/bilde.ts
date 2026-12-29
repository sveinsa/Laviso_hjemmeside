// Gjør kundens bilde om til et omriss i én farge. Alt skjer i nettleseren, og selve bildet sendes ikke.
import { MAKS_PUNKTER } from '../../delt/skilt';

export interface Raster { b: number; h: number; v: Float32Array; terskel: number }

export async function lesBilde(fil: File): Promise<Raster> {
  if (fil.size > 25_000_000) throw new Error('Bildet er for stort. Velg et på under 25 MB.');
  const url = URL.createObjectURL(fil);
  try {
    const img = new Image(); img.src = url;
    await img.decode().catch(() => { throw new Error('Bildet kunne ikke åpnes. Bruk JPG, PNG eller SVG.'); });
    const bb = img.naturalWidth || 300, hh = img.naturalHeight || 300, s = 236 / Math.max(bb, hh), b = Math.max(8, Math.round(bb * s)) + 8, h = Math.max(8, Math.round(hh * s)) + 8;
    const k = Object.assign(document.createElement('canvas'), { width: b, height: h }), c = k.getContext('2d', { willReadFrequently: true })!;
    c.imageSmoothingQuality = 'high'; c.drawImage(img, 4, 4, b - 8, h - 8);
    const d = c.getImageData(0, 0, b, h).data, v = new Float32Array(b * h);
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
    return { b, h, v: glatt(v, b, h), terskel: Math.min(0.92, Math.max(0.08, terskel)) };
  } finally { URL.revokeObjectURL(url); }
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
export function finnOmriss(r: Raster, terskel: number, snu: boolean): number[][] {
  const { b, h } = r, n = b + 2, m = h + 2, f = (i: number, j: number) => {
    if (i < 1 || j < 1 || i > b || j > h) return -1;
    const x = i - 1, y = j - 1; if (x < 3 || y < 3 || x > b - 4 || y > h - 4) return -1; // egen ramme gir alltid lukkede linjer
    const d = r.v[y * b + x] - terskel; return (snu ? -d : d) || 1e-6;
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
    if (l.length > 5 && Math.abs(ar) / 2 > 14) linjer.push(l);
  }
  if (!linjer.length) throw new Error('Fant ikke noe motiv. Flytt på skyveren, eller prøv et bilde med tydeligere kontrast.');
  const s = 1000 / Math.max(n, m);
  for (const e of [0.35, 0.6, 1, 1.6]) {
    const ut = linjer.map((l) => forenkle([...l, l[0]], e).slice(0, -1)).filter((l) => l.length > 2).map((l) => l.flatMap(([x, y]) => [Math.round(x * s), Math.round(y * s)]));
    if (ut.reduce((a, l) => a + l.length / 2, 0) <= MAKS_PUNKTER) return ut;
  }
  throw new Error('Bildet har for mange detaljer. Logoer, silhuetter og enkle tegninger fungerer best.');
}
