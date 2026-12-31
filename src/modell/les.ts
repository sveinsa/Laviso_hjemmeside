// Leser STL, OBJ og 3MF i nettleseren, og regner ut mål, volum og flate.
import { strFromU8, unzipSync } from 'fflate';

export const MAKS_MB = 30;
/** pos: trekantene i mm, ni tall per trekant. deler: hvor hver del i filen slutter. */
export interface Lest { pos: Float32Array; volum: number; flate: number; /** Største del, i cm */ maal: number[]; stk: number; tett: boolean }
const ULESELIG = 'Filen kunne ikke leses. Sjekk at den åpner seg i et 3D-program.';
const FOR_TUNG = 'Modellen har for mange detaljer til å beregnes her. Be om pris i stedet.';
const MAKS_TREKANTER = 1_500_000;

function stl(b: ArrayBuffer): Float32Array {
  const d = new DataView(b), n = b.byteLength >= 84 ? d.getUint32(80, true) : 0;
  if (n && b.byteLength >= 84 + n * 50 && b.byteLength < 84 + n * 50 + 1024) {
    if (n > MAKS_TREKANTER) throw new Error(FOR_TUNG);
    const p = new Float32Array(n * 9);
    for (let i = 0, o = 96; i < n; i++, o += 50) for (let k = 0; k < 9; k++) p[i * 9 + k] = d.getFloat32(o + k * 4, true);
    return p;
  }
  const ut: number[] = [];
  for (const m of new TextDecoder().decode(b).matchAll(/vertex\s+(\S+)\s+(\S+)\s+(\S+)/g)) ut.push(+m[1], +m[2], +m[3]);
  if (ut.length % 9) throw new Error(ULESELIG);
  return new Float32Array(ut);
}
function obj(b: ArrayBuffer): Float32Array {
  const v: number[] = [], ut: number[] = [];
  for (const l of new TextDecoder().decode(b).split(/\r?\n/)) {
    if (l.startsWith('v ')) { const [, x, y, z] = l.trim().split(/\s+/); v.push(+x, +y, +z); }
    else if (l.startsWith('f ')) {
      const i = l.trim().split(/\s+/).slice(1).map((s) => { const n = parseInt(s, 10); return n < 0 ? v.length / 3 + n : n - 1; });
      for (let k = 2; k < i.length; k++) for (const j of [i[0], i[k - 1], i[k]]) { if (!(j >= 0 && j * 3 + 2 < v.length)) throw new Error(ULESELIG); ut.push(v[j * 3], v[j * 3 + 1], v[j * 3 + 2]); }
      if (ut.length > MAKS_TREKANTER * 9) throw new Error(FOR_TUNG);
    }
  }
  return new Float32Array(ut);
}
type T = number[];
const enhet: Record<string, number> = { micron: 0.001, millimeter: 1, centimeter: 10, inch: 25.4, foot: 304.8, meter: 1000 };
const attr = (s: string, n: string) => s.match(new RegExp(`(?:^|[\\s:])${n}\\s*=\\s*"([^"]*)"`))?.[1];
const gange = (a: T, b: T): T => [0, 3, 6, 9].flatMap((i) => [0, 1, 2].map((j) => a[i] * b[j] + a[i + 1] * b[j + 3] + a[i + 2] * b[j + 6] + (i === 9 ? b[9 + j] : 0)));
const trans = (s?: string): T => { const t = s?.trim().split(/\s+/).map(Number); return t?.length === 12 && t.every(Number.isFinite) ? t : [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]; };
/** 3MF er en zip med XML. Hver del på platen gir ett sett trekanter. */
function tremf(b: ArrayBuffer): Float32Array[] {
  let sum = 0;
  const filer = unzipSync(new Uint8Array(b), { filter: (f) => { if (!/\.model$/i.test(f.name)) return false; sum += f.originalSize; if (sum > 160e6) throw new Error(FOR_TUNG); return true; } });
  const objekter = new Map<string, { p?: Float32Array; under: { id: string; t: T }[] }>();
  let bygg: { id: string; t: T }[] = [], ganger = 1;
  for (const [navn, data] of Object.entries(filer)) {
    const x = strFromU8(data), sti = `/${navn}`.replace(/^\/+/, '/').toLowerCase();
    const mal = enhet[attr(x.match(/<(?:\w+:)?model\b[^>]*>/)?.[0] ?? '', 'unit') ?? 'millimeter'] ?? 1;
    for (const m of x.matchAll(/<(?:\w+:)?object\b([^>]*)>([\s\S]*?)<\/(?:\w+:)?object>/g)) {
      const id = `${sti}#${attr(m[1], 'id')}`, type = attr(m[1], 'type');
      if (type && !['model', 'solidsupport'].includes(type)) continue;
      const under = [...m[2].matchAll(/<(?:\w+:)?component\b([^>]*)>/g)].map((c) => ({ id: `${(attr(c[1], 'path') ?? sti).toLowerCase()}#${attr(c[1], 'objectid')}`, t: trans(attr(c[1], 'transform')) }));
      const v: number[] = [], ut: number[] = [];
      for (const p of m[2].matchAll(/<(?:\w+:)?vertex\b([^>]*)>/g)) v.push(+(attr(p[1], 'x') ?? NaN), +(attr(p[1], 'y') ?? NaN), +(attr(p[1], 'z') ?? NaN));
      for (const p of m[2].matchAll(/<(?:\w+:)?triangle\b([^>]*)>/g)) { for (const k of ['v1', 'v2', 'v3']) { const j = +(attr(p[1], k) ?? NaN); if (!(j >= 0 && j * 3 + 2 < v.length)) throw new Error(ULESELIG); ut.push(v[j * 3], v[j * 3 + 1], v[j * 3 + 2]); } if (ut.length > MAKS_TREKANTER * 9) throw new Error(FOR_TUNG); }
      objekter.set(id, { p: ut.length ? new Float32Array(ut) : undefined, under });
    }
    const b2 = x.match(/<(?:\w+:)?build\b[^>]*>([\s\S]*?)<\/(?:\w+:)?build>/)?.[1] ?? '';
    const her = [...b2.matchAll(/<(?:\w+:)?item\b([^>]*)>/g)].filter((i) => attr(i[1], 'printable') !== '0').map((i) => ({ id: `${(attr(i[1], 'path') ?? sti).toLowerCase()}#${attr(i[1], 'objectid')}`, t: trans(attr(i[1], 'transform')) }));
    if (her.length) { bygg = her; ganger = mal; }
  }
  let antall = 0;
  const flat = (id: string, t: T, dybde: number): number[][] | Float32Array[] => {
    const o = objekter.get(id); if (!o || dybde > 8) return [];
    const ut: Float32Array[] = [];
    if (o.p) {
      antall += o.p.length / 9; if (antall > MAKS_TREKANTER) throw new Error(FOR_TUNG);
      const p = new Float32Array(o.p.length);
      for (let i = 0; i < p.length; i += 3) { const [x, y, z] = [o.p[i], o.p[i + 1], o.p[i + 2]]; for (let j = 0; j < 3; j++) p[i + j] = (x * t[j] + y * t[3 + j] + z * t[6 + j] + t[9 + j]) * ganger; }
      ut.push(p);
    }
    for (const u of o.under) ut.push(...(flat(u.id, gange(u.t, t), dybde + 1) as Float32Array[]));
    return ut;
  };
  return bygg.map((i) => slaa(flat(i.id, i.t, 0) as Float32Array[])).filter((p) => p.length);
}
function slaa(a: Float32Array[]) { const ut = new Float32Array(a.reduce((s, x) => s + x.length, 0)); let o = 0; for (const x of a) { ut.set(x, o); o += x.length; } return ut; }

export function lesFil(navn: string, b: ArrayBuffer): Lest {
  let deler: Float32Array[];
  try { deler = /\.3mf$/i.test(navn) ? tremf(b) : /\.obj$/i.test(navn) ? [obj(b)] : [stl(b)]; }
  catch (e) { throw e instanceof Error && [FOR_TUNG, ULESELIG].includes(e.message) ? e : new Error(ULESELIG); }
  if (!deler.some((p) => p.length)) throw new Error(ULESELIG);
  let volum = 0, flate = 0, maal = [0, 0, 0], tett = true;
  for (const p of deler) {
    const lav = [Infinity, Infinity, Infinity], hoy = [-Infinity, -Infinity, -Infinity], sum = [0, 0, 0]; let v = 0, f = 0;
    for (let i = 0; i < p.length; i += 3) for (let j = 0; j < 3; j++) { const x = p[i + j]; if (!Number.isFinite(x)) throw new Error(ULESELIG); if (x < lav[j]) lav[j] = x; if (x > hoy[j]) hoy[j] = x; }
    for (let i = 0; i < p.length; i += 9) {
      const ax = p[i] - lav[0], ay = p[i + 1] - lav[1], az = p[i + 2] - lav[2], bx = p[i + 3] - lav[0], by = p[i + 4] - lav[1], bz = p[i + 5] - lav[2], cx = p[i + 6] - lav[0], cy = p[i + 7] - lav[1], cz = p[i + 8] - lav[2];
      const nx = (by - ay) * (cz - az) - (bz - az) * (cy - ay), ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az), nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      sum[0] += nx; sum[1] += ny; sum[2] += nz; f += Math.hypot(nx, ny, nz) / 2; v += (ax * nx + ay * ny + az * nz) / 6;
    }
    // I en tett modell med riktig vendte flater går summen av alle flatene i null
    if (Math.hypot(...sum) / 2 > f * 0.005 || Math.abs(v) < f * 1e-4) tett = false;
    volum += Math.abs(v); flate += f;
    const m = hoy.map((x, j) => (x - lav[j]) / 10).sort((a, b2) => b2 - a); maal = maal.map((x, j) => Math.max(x, m[j]));
  }
  return { pos: deler.length > 1 ? slaa(deler) : deler[0], volum: volum / 1000, flate: flate / 100, maal, stk: deler.length, tett };
}
