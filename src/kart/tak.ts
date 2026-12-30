// Takflater fra Kartverkets laserskanning (nasjonal overflatemodell, én høyde per meter).
import { halv, hjorner, type Utsnitt } from '../../delt/kart';

type P = [number, number]; // meter fra midten av utsnittet, x øst og y nord
export interface Hoydebilde { a: Float32Array; W: number; H: number; /** Bredde og høyde i meter */ bm: number; hm: number }

let sist: { n: string; d: Hoydebilde } | undefined;
/** Gir null når tjenesten ikke svarer. Da tegnes byggene med flate tak. */
export async function hentTak(u: Utsnitt, signal: AbortSignal, tett = 1): Promise<Hoydebilde | null> {
  const h = hjorner(u), [hx, hy] = halv(u), lang = Math.round(Math.min(1100 * tett, u.km * 1000)), W = Math.round(lang * hx), H = Math.round(lang * hy);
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
  const q = c.getImageData(0, 0, W, H).data; const t = new Float32Array(W * H).fill(NaN);
  // Medianen av naboene fjerner piper, antenner og enkeltmålinger
  const nab: number[] = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; if (q[i * 4 + 3] < 128 || !ok(a[i])) continue;
    nab.length = 0; for (let v = Math.max(0, y - 1); v <= Math.min(H - 1, y + 1); v++) for (let u = Math.max(0, x - 1); u <= Math.min(W - 1, x + 1); u++) { const j = v * W + u; if (q[j * 4 + 3] >= 128 && ok(a[j])) nab.push(a[j]); }
    nab.sort((p, r) => p - r); t[i] = nab[nab.length >> 1];
  }
  // Målingene samles til plane takflater, så møner og gesimser blir rette. Uten dette ser takene smeltede ut.
  const px = 1 / m, N = W * H, flate = new Int32Array(N).fill(-1), gx = new Float32Array(N), gy = new Float32Array(N), rest = new Float32Array(N).fill(9);
  /** Minste kvadraters plan z = a + bx + cy fra summene [n, x, y, z, xx, xy, yy, xz, yz] */
  const plan = (s: number[]) => {
    const [n, x, y, z, xx, xy, yy, xz, yz] = s, A = xx - (x * x) / n, B = xy - (x * y) / n, C = yy - (y * y) / n, D = xz - (x * z) / n, E = yz - (y * z) / n, d = A * C - B * B;
    if (d < 1e-6 * (A + C) ** 2 || n < 3) return [z / n, 0, 0];
    const b = (D * C - E * B) / d, c = (E * A - D * B) / d; return [(z - b * x - c * y) / n, b, c];
  };
  const legg = (s: number[], x: number, y: number, z: number) => { s[0]++; s[1] += x; s[2] += y; s[3] += z; s[4] += x * x; s[5] += x * y; s[6] += y * y; s[7] += x * z; s[8] += y * z; };
  const start: number[] = [];
  for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) {
    const i = y * W + x, z = t[i]; if (z !== z) continue;
    const s = [0, 0, 0, 0, 0, 0, 0, 0, 0], q: number[] = [];
    for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) { const w = t[i + v * W + u]; if (Math.abs(w - z) < 1.2 + 1.2 * px * Math.hypot(u, v)) { legg(s, u * px, v * px, w); q.push(u * px, v * px, w); } }
    if (s[0] < 6) continue;
    const [a0, b0, c0] = plan(s); let e = 0; for (let k = 0; k < q.length; k += 3) e += (q[k + 2] - a0 - b0 * q[k] - c0 * q[k + 1]) ** 2;
    gx[i] = b0; gy[i] = c0; rest[i] = Math.sqrt(e / s[0]); if (rest[i] < 0.3 && Math.hypot(b0, c0) < 1.4) start.push(i);
  }
  start.sort((a, b) => rest[a] - rest[b]);
  const planer: number[][] = [], minst = Math.max(6, 18 * m * m), verdi = (k: number, x: number, y: number) => planer[k][0] + planer[k][1] * x + planer[k][2] * y;
  for (const fro of start) {
    if (flate[fro] !== -1) continue;
    const k = planer.length, ox = fro % W, oy = (fro / W) | 0, s = [0, 0, 0, 0, 0, 0, 0, 0, 0], ko = [fro]; let p = [t[fro], gx[fro], gy[fro]], neste = 8; flate[fro] = k; legg(s, 0, 0, t[fro]);
    for (let n = 0; n < ko.length; n++) {
      const i = ko[n];
      for (const j of [i - 1, i + 1, i - W, i + W]) {
        if (j < 0 || j >= N || flate[j] !== -1 || t[j] !== t[j]) continue;
        const x = ((j % W) - ox) * px, y = (((j / W) | 0) - oy) * px;
        if (Math.abs(t[j] - p[0] - p[1] * x - p[2] * y) > 0.35 || (rest[j] < 0.3 && Math.hypot(gx[j] - p[1], gy[j] - p[2]) > 0.3)) continue;
        flate[j] = k; legg(s, x, y, t[j]); ko.push(j); if (s[0] >= neste) { p = plan(s); neste = Math.ceil(neste * 1.4); }
      }
    }
    if (ko.length < minst) { for (const i of ko) flate[i] = -2; continue; } // piper, arker og støy
    p = plan(s); if (Math.hypot(p[1], p[2]) > 1.5) { for (const i of ko) flate[i] = -2; continue; } // vegger mot bakgård
    planer.push([p[0] - p[1] * ox * px - p[2] * oy * px, p[1], p[2]]);
  }
  const naboer = [-1, 1, -W, W, -W - 1, -W + 1, W - 1, W + 1];
  // Resten går til flaten ved siden av som passer best, og ut til veggene følger taket samme plan
  for (let runde = 0; runde < 40; runde++) {
    const ny: [number, number][] = [];
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x; if (flate[i] >= 0) continue; const z = t[i], inne = z === z; if (!inne && runde > 2.5 * m + 1) continue;
      let b = 1e9, v = -1; for (const d of naboer) { const f = flate[i + d]; if (f < 0) continue; const e = inne ? Math.abs(verdi(f, x * px, y * px) - z) : d === -1 || d === 1 || d === W || d === -W ? 0 : 1; if (e < b) { b = e; v = f; } }
      if (v >= 0) ny.push([i, v]);
    }
    if (!ny.length) break; for (const [i, v] of ny) flate[i] = v;
  }
  for (let runde = 0; runde < 4; runde++) for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x, z = t[i]; if (z !== z || flate[i] < 0) continue;
    let b = Math.abs(verdi(flate[i], x * px, y * px) - z) - 0.08, v = flate[i]; for (const d of naboer) { const f = flate[i + d]; if (f < 0 || f === v) continue; const e = Math.abs(verdi(f, x * px, y * px) - z); if (e < b) { b = e; v = f; } } flate[i] = v;
  }
  // Flertallet i nabolaget avgjør, så grensene mellom flatene blir rette
  const R = Math.max(1, Math.round(1.2 * m));
  for (let runde = 0; runde < 3; runde++) {
    const for_ = flate.slice(), tell = new Map<number, number>();
    for (let y = R; y < H - R; y++) for (let x = R; x < W - R; x++) {
      const i = y * W + x, f = for_[i]; if (f < 0 || (for_[i - 1] === f && for_[i + 1] === f && for_[i - W] === f && for_[i + W] === f)) continue;
      tell.clear(); for (let v = -R; v <= R; v++) for (let u = -R; u <= R; u++) { const g = for_[i + v * W + u]; if (g >= 0) tell.set(g, (tell.get(g) ?? 0) + 1); }
      let b = tell.get(f)!, k = f; for (const [g, n] of tell) if (n > b) { b = n; k = g; } flate[i] = k;
    }
  }
  const hent = (x: number, y: number) => {
    const u = X(x) - 0.5, v = Y(y) - 0.5, i = Math.floor(u), j = Math.floor(v), p = u - i, r = v - j; let s = 0, g = 0;
    for (const [di, dj, w] of [[0, 0, (1 - p) * (1 - r)], [1, 0, p * (1 - r)], [0, 1, (1 - p) * r], [1, 1, p * r]]) { const f = flate[Math.min(H - 2, Math.max(1, j + dj)) * W + Math.min(W - 2, Math.max(1, i + di))]; if (f >= 0) { s += verdi(f, u * px, v * px) * (w + 1e-6); g += w + 1e-6; } }
    return g ? s / g : NaN;
  };
  /** Bakken er de laveste målingene rundt bygget */
  return (r: P[]): ((x: number, y: number) => number) | null => {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y] of r) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const i0 = Math.max(0, Math.floor(X(x0 - 5))), i1 = Math.min(W - 1, Math.ceil(X(x1 + 5))), j0 = Math.max(0, Math.floor(Y(y1 + 5))), j1 = Math.min(H - 1, Math.ceil(Y(y0 - 5))), hopp = Math.max(1, Math.floor(Math.sqrt(((i1 - i0) * (j1 - j0)) / 2000))), alle: number[] = [];
    for (let j = j0; j <= j1; j += hopp) for (let i = i0; i <= i1; i += hopp) { const z = a[j * W + i]; if (ok(z)) alle.push(z); }
    if (alle.length < 12) return null;
    alle.sort((p, s) => p - s); const bakke = alle[Math.floor(alle.length * 0.06)], h = r.map(([x, y]) => hent(x, y) - bakke).filter((x) => x === x).sort((p, s) => p - s);
    // Små bygg uten egen takflate får flatt tak i målt høyde. Under 2 meter er bygget revet, eller bygd etter skanningen.
    if (h.length < r.length * 0.7) { const z = alle[Math.floor(alle.length * 0.85)] - bakke; return z > 2 ? () => z : null; }
    const midt = h[h.length >> 1], topp = alle[Math.floor(alle.length * 0.995)] - bakke + 0.5; if (midt < 2) return null;
    return (x, y) => { const z = hent(x, y) - bakke; return z === z ? Math.min(topp, Math.max(2, z)) : midt; };
  };
}
