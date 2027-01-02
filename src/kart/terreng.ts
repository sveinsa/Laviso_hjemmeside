// Lager en enkel 3D-modell av utsnittet, med ekte høyder, vann, veger og skiløyper.
import { avstand, dekker, dreid, halv, hjorner, kuttlinjer, lengde, omriss, type Flate, type Utsnitt } from '../../delt/kart';
import { flate, trekanter, type Del } from '../vis3d';
import { bykart, BYPALETT, byggDeler, dreiBy, hentBy, type Bydata } from './by';
import { overpass } from './osm';
import { hentSti, MAKS_TETT } from './sti';
import { tegnTittel, tittelfelt, type Tittel } from './tittel';
import { hentTak, type Hoydebilde } from './tak';

/** Fargene i modellen. Høyst fem filamenter uten rammen, som printes for seg, så hvert kart kan printes med de fem verktøyene i en P3C. Navnene på filamentene står i KARTFILAMENT i delt/kart.ts. */
export const PALETT = {
  sommer: { vann: '#2f6ea5', skog: '#557f38', fjell: '#cdbd98', tettsted: '#8b8f91', veg: '#1e1f1e' },
  vinter: { vann: '#3a78ad', land: '#f3f2ee', veg: '#8b8f91', loype: '#d3342b' },
  sykkel: { vann: '#2f6ea5', land: '#f3f2ee', skog: '#86a863', veg: '#1e1f1e', sti: '#d3342b' },
  ...BYPALETT,
} as const;
export const FARGENAVN: Record<string, string> = { vann: 'Vann', skog: 'Skog', fjell: 'Jorder, fjell og åpent land', tettsted: 'Tettsted', park: 'Park', veg: 'Veger', land: 'Snø', loype: 'Skiløyper', sti: 'Stier for terrengsykling', bygg: 'Bygninger', landemerke: 'Kirker og landemerker' };
export const fargenavn = (stil: string, k: string) => (stil === 'sykkel' && k === 'land' ? 'Jorder, fjell og åpent land' : stil === 'sykkel' && k === 'veg' ? 'Veger og bygninger' : k === 'land' && stil !== 'vinter' ? 'Bakken' : k === 'veg' && stil in BYPALETT ? 'Gater' : FARGENAVN[k]);
const T = 1024, G = 210, RAMME = 0.075; // bildepunkter og ruter langs den lengste siden, rammebredde
const delt = (u: Flate, n: number) => halv(u).map((x) => Math.max(8, Math.round(n * x)));
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

const bildeFra = (src: string, signal: AbortSignal) => new Promise<HTMLImageElement>((ok, nei) => {
  const i = new Image(); i.crossOrigin = 'anonymous'; const t = setTimeout(() => nei(new Error('tid')), 12_000);
  i.onload = () => { clearTimeout(t); ok(i); }; i.onerror = () => { clearTimeout(t); nei(new Error('Kartdata svarer ikke')); }; signal.addEventListener('abort', () => { i.src = ''; nei(new Error('avbrutt')); }); i.src = src;
});
const lerret = (b: number, h = b) => { const l = document.createElement('canvas'); l.width = b; l.height = h; return [l, l.getContext('2d', { willReadFrequently: true })!] as const; };
const meter = (lat: number, lon: number) => [(lon * Math.PI) / 180 * 6378137, Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) * 6378137];

async function hoyder(u: Utsnitt, signal: AbortSignal, tett: number) {
  const h = hjorner(u), [gx, gy] = delt(u, G * tett); let z = 7; const px = (lat: number, lon: number) => { const n = 256 * 2 ** z, f = (lat * Math.PI) / 180; return [((lon + 180) / 360) * n, ((1 - Math.log(Math.tan(f) + 1 / Math.cos(f)) / Math.PI) / 2) * n]; };
  while (z < 15 && px(h.s, h.o)[0] - px(h.s, h.v)[0] < gx * 1.15) z++;
  const [x0, y0] = px(h.n, h.v), [x1, y1] = px(h.s, h.o), X = Math.floor(x0 / 256), Y = Math.floor(y0 / 256), nx = Math.floor(x1 / 256) - X + 1, ny = Math.floor(y1 / 256) - Y + 1;
  const [, c] = lerret(nx * 256, ny * 256), jobb: Promise<void>[] = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) jobb.push(bildeFra(`https://elevation-tiles-prod.s3.amazonaws.com/terrarium/${z}/${X + i}/${Y + j}.png`, signal).then((b) => { c.drawImage(b, i * 256, j * 256); }));
  await Promise.all(jobb);
  const b = nx * 256, d = c.getImageData(0, 0, b, ny * 256).data, v = (x: number, y: number) => { const i = (Math.min(ny * 256 - 1, Math.max(0, y)) * b + Math.min(b - 1, Math.max(0, x))) * 4; return Math.max(0, d[i] * 256 + d[i + 1] + d[i + 2] / 256 - 32768); };
  const ut = new Float32Array((gx + 1) * (gy + 1));
  for (let j = 0; j <= gy; j++) for (let i = 0; i <= gx; i++) { const x = x0 - X * 256 + ((x1 - x0) * i) / gx, y = y0 - Y * 256 + ((y1 - y0) * j) / gy, a = Math.floor(x), e = Math.floor(y), fx = x - a, fy = y - e; ut[j * (gx + 1) + i] = (v(a, e) * (1 - fx) + v(a + 1, e) * fx) * (1 - fy) + (v(a, e + 1) * (1 - fx) + v(a + 1, e + 1) * fx) * fy; }
  return ut;
}

/** Skiløyper fra OpenStreetMap. Svarer ikke tjenesten, brukes Kartverkets løyper. */
async function loyper(u: Utsnitt, signal: AbortSignal): Promise<[number, number][][] | null> {
  const h = hjorner(u), a = new AbortController(), t = setTimeout(() => a.abort(), 16_000); signal.addEventListener('abort', () => a.abort());
  try {
    return (await overpass(`[out:json][timeout:8];way["piste:type"="nordic"](${[h.s, h.v, h.n, h.o].map((x) => x.toFixed(4)).join()});out geom qt 3000;`, a.signal)).map((e) => (e.geometry ?? []).map((p: any) => [p.lat, p.lon]));
  } catch { return null; } finally { clearTimeout(t); }
}

async function fargekart(u: Utsnitt, signal: AbortSignal, tett: number): Promise<{ farger: HTMLCanvasElement; hus: boolean }> {
  const h = hjorner(u), [vx, sy] = meter(h.s, h.v), [ox, ny] = meter(h.n, h.o), [WB, WH] = delt(u, 768 * tett), [B, H] = delt(u, T * tett);
  const wms = (lag: string, tjeneste = 'wms.topo') => bildeFra(`https://wms.geonorge.no/skwms1/${tjeneste}?service=WMS&version=1.3.0&request=GetMap&layers=${lag}&styles=&crs=EPSG:3857&bbox=${vx},${sy},${ox},${ny}&width=${WB}&height=${WH}&format=image/png&transparent=true`, signal);
  const data = (b: HTMLImageElement) => { const [, c] = lerret(B, H); c.imageSmoothingEnabled = false; c.drawImage(b, 0, 0, B, H); return c.getImageData(0, 0, B, H).data; };
  const vinter = u.stil === 'vinter', sykkel = u.stil === 'sykkel', P = vinter ? PALETT.vinter : sykkel ? PALETT.sykkel : PALETT.sommer;
  const [areal, vann, elver, veger, ski, osm] = await Promise.all([vinter ? null : wms('kd_arealdekkeflate').then(data), wms('kd_vannflate').then(data), wms('kd_elver').then(data), wms('kd_veger').then(data), vinter ? loyper(u, signal) : null, vinter ? null : hentSti(u, signal, sykkel, u.km / tett)]);
  const loypebilde = vinter && !ski ? await wms('Skiloype', 'wms.friluftsruter2').then(data).catch(() => null) : null;
  const [l, c] = lerret(B, H), ut = c.createImageData(B, H), d = ut.data;
  // Kartverkets farger for arealdekke, og hva de blir i modellen
  // Når alle husene er med, trengs ikke en egen farge på tettsteder
  const hus = !!osm?.hus.length, alle = hus && u.km / tett <= MAKS_TETT, s0 = PALETT.sommer, S = sykkel ? { skog: PALETT.sykkel.skog, fjell: PALETT.sykkel.land, tettsted: PALETT.sykkel.land } : { ...s0, tettsted: alle ? s0.fjell : s0.tettsted }, klasser: [number[], string][] = [[[210, 230, 124], S.skog], [[254, 247, 163], S.fjell], [[250, 217, 188], S.tettsted], [[247, 190, 140], S.tettsted], [[215, 215, 215], S.tettsted], [[183, 223, 246], S.fjell], [[191, 226, 246], S.fjell], [[155, 185, 60], S.skog], [[254, 254, 230], S.fjell], [[254, 254, 254], S.fjell]];
  const farger = new Map<number, number[]>(), sett = (i: number, f: number[]) => { d[i] = f[0]; d[i + 1] = f[1]; d[i + 2] = f[2]; };
  const land = rgb(vinter ? PALETT.vinter.land : S.fjell), V = rgb(P.vann);
  for (let i = 0; i < d.length; i += 4) {
    d[i + 3] = 255; let f = land;
    if (areal && areal[i + 3] > 127) { const k = (areal[i] << 16) | (areal[i + 1] << 8) | areal[i + 2]; f = farger.get(k)!; if (!f) { let b = 1e9; for (const [q, n] of klasser) { const a = (q[0] - areal[i]) ** 2 + (q[1] - areal[i + 1]) ** 2 + (q[2] - areal[i + 2]) ** 2; if (a < b) { b = a; f = rgb(n); } } farger.set(k, f); } }
    sett(i, vann[i + 3] > 127 && vann[i + 2] > 200 ? V : f);
  }
  // Linjene gjøres litt tykkere enn på kartet, slik de må være for å printes
  const tykk = (q: Uint8ClampedArray, r: number, f: (i: number) => number[]) => { for (let y = r; y < H - r; y++) for (let x = r; x < B - r; x++) { const i = (y * B + x) * 4; if (q[i + 3] < 90) continue; const g = f(i); for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) sett(((y + a) * B + x + b) * 4, g); } };
  tykk(elver, 1, () => V);
  const veg = rgb(P.veg), pkt = (la: number, lo: number) => { const [x, y] = meter(la, lo); return [((x - vx) / (ox - vx)) * B, ((ny - y) / (ny - sy)) * H]; };
  if (osm && hus) { // husene tegnes minst 1 mm brede på et kart på 24 cm, ellers kan de ikke printes
    c.putImageData(ut, 0, 0); c.fillStyle = sykkel ? P.veg : s0.tettsted; const m = 3.8, tettsted = (x: number, y: number) => { const i = (Math.min(H - 1, Math.max(0, Math.round(y))) * B + Math.min(B - 1, Math.max(0, Math.round(x)))) * 4; return !!areal && areal[i + 3] > 127 && areal[i] > 210 && areal[i + 1] < 225 && areal[i + 1] > 185 && areal[i + 2] < 220; };
    for (const [s, v, n, o] of osm.hus) { const [x0, y0] = pkt(n, v), [x1, y1] = pkt(s, o), b = Math.max(m, x1 - x0), h = Math.max(m, y1 - y0); if (!alle && tettsted((x0 + x1) / 2, (y0 + y1) / 2)) continue; c.fillRect(Math.round((x0 + x1 - b) / 2), Math.round((y0 + y1 - h) / 2), Math.round(b), Math.round(h)); }
    d.set(c.getImageData(0, 0, B, H).data);
  }
  tykk(veger, 1, () => veg);
  c.putImageData(ut, 0, 0);
  if (osm && sykkel) { // stier merket for terrengsykling er hele og tykke, andre stier er stiplet
    c.strokeStyle = PALETT.sykkel.sti; c.lineJoin = c.lineCap = 'round';
    for (const [l, b, strek] of [[osm.andre, 2.8, [7, 7]], [osm.stier, u.km / tett > 8 ? 4 : 5, []]] as const) { c.lineWidth = b; c.setLineDash([...strek]); for (const w of l) { c.beginPath(); w.forEach(([la, lo], i) => { const [x, y] = pkt(la, lo); if (i) c.lineTo(x, y); else c.moveTo(x, y); }); c.stroke(); } }
    c.setLineDash([]);
  }
  if (vinter) {
    const L = PALETT.vinter.loype;
    if (ski) { c.strokeStyle = L; c.lineWidth = 4.2; c.lineJoin = c.lineCap = 'round'; for (const w of ski) { c.beginPath(); w.forEach(([la, lo], i) => { const [x, y] = meter(la, lo), X = ((x - vx) / (ox - vx)) * B, Y = ((ny - y) / (ny - sy)) * H; if (i) c.lineTo(X, Y); else c.moveTo(X, Y); }); c.stroke(); } }
    else if (loypebilde) { const g = c.getImageData(0, 0, B, H), q = g.data, f = rgb(L); for (let i = 0; i < q.length; i += 4) if (loypebilde[i + 3] > 90) [q[i], q[i + 1], q[i + 2]] = f; c.putImageData(g, 0, 0); }
  }
  return { farger: l, hus: alle };
}

/** Rammen er 7,5 % av lengste side, men aldri bredere enn 18 mm */
export const rammebredde = (f: Flate & { brikker?: number }) => (f.brikker ? 0 : Math.min(2 * RAMME, (2 * 1.8) / Math.max(f.b, f.h)));
/** Hjørnene på et puslespill er runde, som andel av halve siden */
const HJORNE = 0.18;
/** Den lyse kanten langs skillene tas ikke med over feltet med tittel, så bokstavene er lette å lese */
/** Skillene mellom brikkene og den runde ytterkanten, tegnet over et bilde på b punkter */
export function tegnBrikker(c: CanvasRenderingContext2D, b: number, n: number, utenfor?: string, tykk = 1, felt?: { x: number; y: number; b: number; h: number } | null, side = 1) {
  if (utenfor) { c.fillStyle = utenfor; c.beginPath(); c.rect(0, 0, b, b); c.roundRect(0, 0, b, b, (HJORNE * b) / 2); c.fill('evenodd'); }
  c.save(); c.beginPath(); c.roundRect(0, 0, b, b, (HJORNE * b) / 2); c.clip(); c.lineJoin = 'round';
  for (const [farge, bredde, flytt] of [[`rgba(255,255,255,${tykk > 1 ? 0.9 : 0.55})`, (b / 420) * (tykk > 1 ? tykk * 2.1 : 1), tykk > 1 ? 0 : b / 700], ['rgba(20,22,19,.8)', (b / 420) * tykk, 0]] as const) { c.save(); if (felt && farge.startsWith('rgba(255')) { const k = b / side; c.beginPath(); c.rect(0, 0, b, b); c.roundRect(felt.x * k, felt.y * k, felt.b * k, felt.h * k, 3.5 * k); c.clip('evenodd'); } c.strokeStyle = farge; c.lineWidth = bredde; for (const l of kuttlinjer(n)) { c.beginPath(); l.forEach(([x, y], i) => { const X = ((x + 1) / 2) * b + flytt, Y = ((1 - y) / 2) * b + flytt; if (i) c.lineTo(X, Y); else c.moveTo(X, Y); }); c.stroke(); } c.restore(); }
  c.restore(); c.strokeStyle = '#1b1c1a'; c.lineWidth = b / 300; c.beginPath(); c.roundRect(b / 600, b / 600, b - b / 300, b - b / 300, (HJORNE * b) / 2); c.stroke();
}
/** Hva som skal stå på rammen i tillegg til navnet */
export type Ramme = Pick<Utsnitt, 'nord' | 'skala' | 'rot' | 'brikker' | 'relieff'> & Tittel & { stil?: Utsnitt['stil'] };
/** Rammen sett ovenfra, med navn, målestokk og nord. Brukes både i velgeren og i 3D. str er lengste side med ramme. */
export function tegnRamme(str: number, navn: string, u: Flate & Ramme & { km: number }) {
  if (u.brikker) { const [l, c] = lerret(str); tegnTittel(c, str, Math.max(u.b, u.h) * 10, navn, u, u.stil !== 'sommer'); tegnBrikker(c, str, u.brikker, 'rgba(16,18,15,.5)', 1, tittelfelt(Math.max(u.b, u.h) * 10, navn, u), Math.max(u.b, u.h) * 10); return l; }
  const e = rammebredde(u), [hx, hy] = halv(u), S = str / (2 + 2 * e), B = Math.round((2 * hx + 2 * e) * S), H = Math.round((2 * hy + 2 * e) * S), [l, c] = lerret(B, H), r = e * S, X = B / 2, Y = H / 2;
  const linje = (ut: number) => omriss(u, ut).forEach(([x, y], i) => (i ? c.lineTo(X + x * S, Y - y * S) : c.moveTo(X + x * S, Y - y * S)));
  c.fillStyle = '#171816'; c.beginPath(); if (u.fasong === 'firkant') c.roundRect(0, 0, B, H, r * 0.42); else { linje(e); c.closePath(); } linje(0); c.closePath(); c.fill('evenodd');
  c.strokeStyle = 'rgba(255,255,255,.16)'; c.lineWidth = Math.max(1, str / 700); c.beginPath(); linje(0); c.closePath(); c.stroke();
  c.fillStyle = c.strokeStyle = '#efeee9'; c.textBaseline = 'middle';
  const skrift = (s: number) => { c.font = `600 ${s}px "Hanken Grotesk Variable", sans-serif`; }, rund = u.fasong === 'rund', radius = S + r * 0.5;
  /** Tekst langs sirkelen. v er vinkelen fra toppen eller bunnen, mot høyre. */
  const bue = (t: string, v: number, bunn: boolean) => { c.textAlign = 'center'; for (const g of t) { const b = c.measureText(g).width / radius; v += b / 2; c.save(); c.translate(X + radius * Math.sin(v), Y - radius * Math.cos(v) * (bunn ? -1 : 1)); c.rotate(bunn ? -v : v); c.fillText(g, 0, 0); c.restore(); v += b / 2; } return v; };
  if (navn) {
    const t = navn.toUpperCase(), plass = rund ? radius * 2 : u.fasong === 'sekskant' ? hx * S * 0.96 : B * 0.8; let s = r * 0.5; const vidde = () => { skrift(s); c.letterSpacing = `${s * 0.16}px`; return c.measureText(t).width; };
    while (vidde() > plass) s *= 0.94;
    if (rund) bue(t, -[...t].reduce((q, g) => q + c.measureText(g).width, 0) / radius / 2, false); else { c.textAlign = 'center'; c.fillText(t, X, r * 0.54); }
    c.letterSpacing = '0px';
  }
  const steg = [0.05, 0.1, 0.2, 0.25, 0.5, 1, 2, 5, 10].find((x) => x >= u.km / 8) ?? 10, lb = (steg / u.km) * 2 * S, s = r * 0.36, y = H - r * 0.52, nord = (nx: number, ny: number) => { c.textAlign = 'right'; c.fillText('N', nx - s * 0.2, ny); c.save(); c.translate(nx + s * 0.42, ny); c.rotate((-(u.rot ?? 0) * Math.PI) / 180); c.beginPath(); c.moveTo(0, -s * 0.5); c.lineTo(s * 0.38, s * 0.42); c.lineTo(0, s * 0.2); c.lineTo(-s * 0.38, s * 0.42); c.closePath(); c.fill(); c.restore(); }; // pilen peker mot nord også når kartet er dreid
  skrift(s); c.lineWidth = Math.max(1, r * 0.05);
  if (rund) {
    const v = lb / radius, start = -v / 2, felt = (til: number, fyll: boolean) => { c.beginPath(); c.arc(X, Y, radius + s * 0.22, Math.PI / 2 - start, Math.PI / 2 - til, true); c.arc(X, Y, radius - s * 0.22, Math.PI / 2 - til, Math.PI / 2 - start); c.closePath(); if (fyll) c.fill(); else c.stroke(); };
    if (u.skala === false) { if (u.nord !== false) nord(X, Y + radius); return l; }
    felt(start + v, false); felt(start + v / 2, true);
    bue('0', start - (c.measureText('0').width + s * 0.3) / radius, true); const n = bue(lengde(steg), start + v + (s * 0.35) / radius, true) + (s * 2.2) / radius; if (u.nord !== false) nord(X + radius * Math.sin(n), Y + radius * Math.cos(n));
  } else {
    const sek = u.fasong === 'sekskant', x = sek ? X - (hx * S) / 2 + s * 0.8 : r * 1.35;
    if (u.skala !== false) { c.textAlign = 'right'; c.fillText('0', x - s * 0.3, y); c.strokeRect(x, y - s * 0.22, lb, s * 0.44); c.fillRect(x, y - s * 0.22, lb / 2, s * 0.44); c.textAlign = 'left'; c.fillText(lengde(steg), x + lb + s * 0.35, y); }
    if (u.nord !== false) nord(sek ? X + (hx * S) / 2 - s * 0.7 : B - r * 1.5, y);
  }
  return l;
}

export interface Terreng { h: Float32Array; b: number; hh: number; farger: HTMLCanvasElement; km: number; stil: Utsnitt['stil']; /** Husene er tegnet på kartet */ hus?: boolean; by?: { d: Bydata; sjo: Uint8ClampedArray; stil: 'lys' | 'farger'; bygg: boolean; tak: Hoydebilde | null } }
let sist: { n: string; t: Terreng } | undefined;
export async function hentTerreng(u: Utsnitt, signal: AbortSignal): Promise<Terreng> {
  if (!u.rot) return hentRett(u, signal);
  // Et dreid kart lages av kvadratet rundt. Det er likt for alle vinkler, så det hentes bare én gang.
  const k = dekker(u), n = [u.lat, u.lon, u.km, u.b / u.h, u.stil, u.bygg].join(), t = sist?.n === n ? sist.t : await hentRett(k, signal, k.km / u.km);
  sist = { n, t }; return drei(t, u, k.km);
}
const punkter = (c: CanvasRenderingContext2D, l: HTMLCanvasElement) => c.getImageData(0, 0, l.width, l.height).data;
/** Skjærer det dreide utsnittet ut av kvadratet rundt. km er siden i kvadratet. */
function drei(t: Terreng, u: Utsnitt, km: number): Terreng {
  const [hx, hy] = halv(u), k = u.km / km, d = dreid(u.rot), n = Math.round(Math.sqrt(t.h.length)) - 1, [gx, gy] = delt(u, G), h = new Float32Array((gx + 1) * (gy + 1));
  for (let j = 0; j <= gy; j++) for (let i = 0; i <= gx; i++) {
    const [o, v] = d(((i / gx) * 2 - 1) * hx, (1 - (j / gy) * 2) * hy), x = Math.min(n - 1e-6, Math.max(0, ((o * k + 1) / 2) * n)), y = Math.min(n - 1e-6, Math.max(0, ((1 - v * k) / 2) * n)), a = Math.floor(x), b = Math.floor(y), p = x - a, q = y - b, z = (e: number, f: number) => t.h[f * (n + 1) + e];
    h[j * (gx + 1) + i] = (z(a, b) * (1 - p) + z(a + 1, b) * p) * (1 - q) + (z(a, b + 1) * (1 - p) + z(a + 1, b + 1) * p) * q;
  }
  const [B, H] = delt(u, T), [l, c] = lerret(B, H), S = Math.max(B, H) / k; c.imageSmoothingEnabled = !t.by; c.translate(B / 2, H / 2); c.rotate((-u.rot! * Math.PI) / 180); c.drawImage(t.farger, -S / 2, -S / 2, S, S);
  return { h, b: u.b, hh: u.h, farger: l, km: u.km, stil: t.stil, hus: t.hus, ...(t.by && { by: { ...t.by, d: dreiBy(t.by.d, u.rot!), sjo: punkter(c, l), tak: t.by.tak && dreiTak(t.by.tak, u, d) } }) };
}
function dreiTak(t: Hoydebilde, u: Utsnitt, d: ReturnType<typeof dreid>): Hoydebilde {
  const [hx, hy] = halv(u), bm = u.km * 1000 * hx, hm = u.km * 1000 * hy, m = t.W / t.bm, W = Math.round(bm * m), H = Math.round(hm * m), a = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const [o, n] = d(((x + 0.5) / W - 0.5) * bm, (0.5 - (y + 0.5) / H) * hm), i = Math.floor((o / t.bm + 0.5) * t.W), j = Math.floor((0.5 - n / t.hm) * t.H); a[y * W + x] = i >= 0 && j >= 0 && i < t.W && j < t.H ? t.a[j * t.W + i] : -9999; }
  return { a, W, H, bm, hm };
}
/** tett: hvor mye større enn utsnittet området er. Oppløsningen følger med, så linjer og detaljer blir like tykke. */
async function hentRett(u: Utsnitt, signal: AbortSignal, tett = 1): Promise<Terreng> {
  if (u.stil === 'lys' || u.stil === 'farger') {
    const [B, H] = delt(u, T * tett), k = hjorner(u), [vx, sy] = meter(k.s, k.v), [ox, ny] = meter(k.n, k.o);
    const [h, d, tak, vann] = await Promise.all([hoyder(u, signal, tett), hentBy(u, signal, tett), u.bygg ? hentTak(u, signal, tett) : null, bildeFra(`https://wms.geonorge.no/skwms1/wms.topo?service=WMS&version=1.3.0&request=GetMap&layers=kd_vannflate,fkb_vann,vann_omrade&styles=&crs=EPSG:3857&bbox=${vx},${sy},${ox},${ny}&width=${B}&height=${H}&format=image/png&transparent=true`, signal)]);
    const [l, c] = lerret(B, H); c.drawImage(vann, 0, 0, B, H);
    return { h, b: u.b, hh: u.h, farger: l, km: u.km, stil: u.stil, by: { d, sjo: c.getImageData(0, 0, B, H).data, stil: u.stil, bygg: !!u.bygg, tak } };
  }
  const [h, kart] = await Promise.all([hoyder(u, signal, tett), fargekart(u, signal, tett)]);
  return { h, b: u.b, hh: u.h, ...kart, km: u.km, stil: u.stil };
}
export interface Modell { deler: Del[]; /** Bygg som er store nok, og alle i utsnittet */ med?: number; alle?: number; /** Takene er målt */ tak?: boolean }
/** Flatt puslespill viser høydene som kurver i samme farge som vegene, slik Bymarka-puslespillet gjør. I 3D formes terrenget i stedet. */
function brikkeDeler(t: Terreng, n: number, lav: number, hoy: number, mm: number, relieff: boolean, navn: string, tittel: Tittel): Modell {
  const N = 1536, [l, c] = lerret(N), gx = Math.round(Math.sqrt(t.h.length)) - 1, steg = [5, 10, 20, 25, 50, 100, 200].find((x) => (hoy - lav) / x <= (t.stil === 'vinter' ? 13 : 9)) ?? 250;
  c.save(); c.beginPath(); c.roundRect(0, 0, N, N, (HJORNE * N) / 2); c.clip(); c.drawImage(t.farger, 0, 0, N, N);
  const bilde = c.getImageData(0, 0, N, N), d = bilde.data, vinter = t.stil === 'vinter', sykkel = t.stil === 'sykkel', G = PALETT.sykkel;
  // Kurvene er grå, så vegene synes. Sykkelkartet har ikke grått, så der er de grønne på åpent land og hvite i skogen.
  const f = rgb(vinter ? PALETT.vinter.veg : sykkel ? G.skog : PALETT.sommer.tettsted), skog = rgb(G.skog), lys = rgb(G.land), fri = (vinter ? [PALETT.vinter.vann, PALETT.vinter.loype] : sykkel ? [G.vann, G.sti, G.veg] : [PALETT.sommer.vann, PALETT.sommer.veg, PALETT.sommer.tettsted]).map(rgb);
  const z = (x: number, y: number) => { const a = Math.min(gx - 1e-6, (x / N) * gx), b = Math.min(gx - 1e-6, (y / N) * gx), i = Math.floor(a), j = Math.floor(b), p = a - i, q = b - j, o = j * (gx + 1) + i; return (t.h[o] * (1 - p) + t.h[o + 1] * p) * (1 - q) + (t.h[o + gx + 1] * (1 - p) + t.h[o + gx + 2] * p) * q; };
  const styrke = vinter ? 0.6 : 0.75; // svakere enn i printen, så brikkene synes
  const trinn = new Int16Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) trinn[y * N + x] = Math.floor(z(x, y) / steg);
  const lik = (i: number, g: number[]) => Math.abs(d[i] - g[0]) + Math.abs(d[i + 1] - g[1]) + Math.abs(d[i + 2] - g[2]) < 60;
  if (!relieff) for (let y = 0; y < N - 2; y++) for (let x = 0; x < N - 2; x++) { const o = y * N + x, i = o * 4; if ((trinn[o] !== trinn[o + 2] || trinn[o] !== trinn[o + 2 * N]) && !fri.some((g) => lik(i, g))) { const g = sykkel && lik(i, skog) ? lys : f; for (let k = 0; k < 3; k++) d[i + k] = d[i + k] * (1 - styrke) + g[k] * styrke; } }
  c.putImageData(bilde, 0, 0); c.restore(); tegnTittel(c, N, mm, navn, tittel, vinter || sykkel);
  // Hjørnene klippes bort igjen, for putImageData følger ikke utklippet
  c.globalCompositeOperation = 'destination-in'; c.beginPath(); c.roundRect(0, 0, N, N, (HJORNE * N) / 2); c.fill(); c.globalCompositeOperation = 'source-over';
  tegnBrikker(c, N, n, undefined, 1.5, tittelfelt(mm, navn, tittel), mm);
  const side = vinter || sykkel ? '#d9d8d3' : '#b9aa88', topp = (2 * 4) / mm, kant: number[][] = [], r = HJORNE, v: number[][] = [], tr: number[][] = [];
  for (const [x, y, fra] of [[1 - r, 1 - r, 0], [r - 1, 1 - r, 90], [r - 1, r - 1, 180], [1 - r, r - 1, 270]]) for (let i = 0; i <= 10; i++) { const a = ((fra + i * 9) * Math.PI) / 180; kant.push([x + r * Math.cos(a), y + r * Math.sin(a)]); }
  const pr = 2 / (t.km * 1000), ov = Math.min(2.4, 0.4 / Math.max(0.02, (hoy - lav) * pr)), terr = (x: number, y: number) => topp + (z(Math.min(N - 1, Math.max(0, ((x + 1) / 2) * N)), Math.min(N - 1, Math.max(0, ((1 - y) / 2) * N))) - lav) * pr * ov;
  // I 3D ligger tittelen på en flate som er jevn, så bokstavene blir rene
  const F = relieff ? tittelfelt(mm, navn, tittel) : null, e = (m: number) => (m / mm) * 2 - 1, hoyder = F ? Array.from({ length: 400 }, (_, i) => terr(e(F.x + ((i % 20) / 19) * F.b), -e(F.y + (Math.floor(i / 20) / 19) * F.h))).sort((a, b) => a - b) : [], platå = hoyder[320];
  const hz = (x: number, y: number) => { if (F) { const a = ((x + 1) / 2) * mm, b = ((1 - y) / 2) * mm; if (a > F.x - 0.8 && a < F.x + F.b + 0.8 && b > F.y - 0.8 && b < F.y + F.h + 0.8) return platå; } return terr(x, y); };
  if (relieff) { // kanten deles tett, så sidene følger terrenget
    const tett = kant.flatMap(([x, y], i) => { const [a, b] = kant[(i + 1) % kant.length], m = Math.max(1, Math.round(Math.hypot(a - x, b - y) * 90)); return Array.from({ length: m }, (_, k) => [x + ((a - x) * k) / m, y + ((b - y) * k) / m]); });
    kant.length = 0; kant.push(...tett);
  }
  for (const [x, y] of kant) v.push([x, y, 0], [x, y, relieff ? hz(x, y) : topp]);
  kant.forEach((_, i) => { const a = i * 2, b = ((i + 1) % kant.length) * 2; tr.push([a, b, b + 1], [a, b + 1, a + 1]); });
  const [s, k] = lerret(512); k.shadowColor = 'rgba(0,0,0,.6)'; k.shadowBlur = 34; k.shadowOffsetX = 7; k.shadowOffsetY = 11; k.beginPath(); k.roundRect(92, 92, 328, 328, 30); k.fill();
  const bunn = [flate((2 * 512) / 328, (2 * 512) / 328, -0.004, s, true), { ...trekanter(v, tr), farge: side }];
  if (!relieff) return { deler: [...bunn, flate(2, 2, topp, l, true)] };
  // Punkter utenfor de runde hjørnene trekkes inn til buen
  const M = 200, d2 = 2 / M, pos: number[] = [], norm: number[] = [], uv: number[] = [], inn = (x: number, y: number) => { const q = 1 - r, a = Math.abs(x) - q, b = Math.abs(y) - q; if (a <= 0 || b <= 0) return [x, y]; const e = Math.hypot(a, b); return e <= r ? [x, y] : [Math.sign(x) * (q + (a * r) / e), Math.sign(y) * (q + (b * r) / e)]; };
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) for (const [a, b] of [[0, 1], [1, 1], [1, 0], [0, 1], [1, 0], [0, 0]]) {
    const [x, y] = inn(-1 + (i + a) * d2, 1 - (j + b) * d2), dx = (hz(x - d2, y) - hz(x + d2, y)) / (2 * d2), dy = (hz(x, y - d2) - hz(x, y + d2)) / (2 * d2), e = Math.hypot(dx, dy, 1);
    pos.push(x, y, hz(x, y)); norm.push(dx / e, dy / e, 1 / e); uv.push((x + 1) / 2, (y + 1) / 2);
  }
  // Lerretet får bunnfarge i hjørnene, så kanten ikke blir gjennomsiktig
  c.globalCompositeOperation = 'destination-over'; c.fillStyle = side; c.fillRect(0, 0, N, N);
  return { deler: [...bunn, { pos: new Float32Array(pos), norm: new Float32Array(norm), uv: new Float32Array(uv), tekstur: l }] };
}
/** Lengste side er 2 enheter uten ramme. f gir fasongen og størrelsen den printes i. */
export function terrengDeler(t: Terreng, navn: string, f: Flate & Ramme): Modell {
  let lav = 1e9, hoy = -1e9; for (const x of t.h) { lav = Math.min(lav, x); hoy = Math.max(hoy, x); }
  if (f.brikker) return brikkeDeler(t, f.brikker, lav, hoy, Math.max(f.b, f.h) * 10, !!f.relieff, navn, f);
  const mm = Math.max(f.b, f.h) * 10, fra = { b: t.b, h: t.hh, fasong: f.fasong }, [gx, gy] = delt(fra, G), [hx, hy] = halv(f), e = rammebredde(f);
  const pr = 2 / (t.km * 1000), bunn = 0.1, ov = Math.min(t.by ? 1.35 : 2.4, 0.46 / Math.max(0.02, (hoy - lav) * pr)), n = gx + 1; // høydene overdrives litt, som i modellene
  const z = (i: number, j: number) => bunn + (t.h[Math.min(gy, Math.max(0, j)) * n + Math.min(gx, Math.max(0, i))] - lav) * pr * ov;
  const pos: number[] = [], norm: number[] = [], uv: number[] = [];
  // Et punkt utenfor omrisset flyttes inn til kanten, så runde og sekskantede kart får en ren kant
  const punkt = (i: number, j: number) => { const x = ((i / gx) * 2 - 1) * hx, y = (1 - (j / gy) * 2) * hy, a = avstand(f, x, y); return a > 1 ? [x / a, y / a, 0] : [x, y, 1]; };
  for (let j = 0; j < gy; j++) for (let i = 0; i < gx; i++) {
    if (f.fasong !== 'firkant' && ![[0, 0], [1, 0], [0, 1], [1, 1]].some(([a, b]) => punkt(i + a, j + b)[2])) continue;
    for (const [a, b] of [[0, 1], [1, 1], [1, 0], [0, 1], [1, 0], [0, 0]]) {
      const I = i + a, J = j + b, dx = (z(I - 1, J) - z(I + 1, J)) / ((4 * hx) / gx), dy = (z(I, J + 1) - z(I, J - 1)) / ((4 * hy) / gy), l = Math.hypot(dx, dy, 1), [x, y] = punkt(I, J);
      pos.push(x, y, z(I, J)); norm.push(dx / l, dy / l, 1 / l); uv.push((x / hx + 1) / 2, (y / hy + 1) / 2);
    }
  }
  // Rammen: topp med tekst, og sider ute og inne
  const topp = 0.17, v: number[][] = [], tr: number[][] = [], R = 1 + e;
  for (const [kant, ut] of [[omriss(f, e - 0.004), 1], [omriss(f), 0]] as const) { const o = v.length, N = kant.length; for (const [x, y] of kant) v.push([x, y, 0], [x, y, topp]); for (let i = 0; i < N; i++) { const a = o + i * 2, b = o + ((i + 1) % N) * 2; tr.push(...(ut ? [[a, b, b + 1], [a, b + 1, a + 1]] : [[a, b + 1, b], [a, a + 1, b + 1]])); } }
  const [s, c] = lerret(512); c.shadowColor = 'rgba(0,0,0,.7)'; c.shadowBlur = 46; c.shadowOffsetX = 12; c.shadowOffsetY = 18; c.beginPath(); for (const [x, y] of omriss(f, e)) c.lineTo(256 + (x / R) * 164, 256 - (y / R) * 164); c.fill();
  let farger = t.farger, by: ReturnType<typeof byggDeler> | undefined;
  if (t.by) {
    const [l] = lerret(t.farger.width, t.farger.height); farger = l; bykart(l, t.by.d, t.by.stil, t.km, mm, t.by.sjo);
    if (t.by.bygg) by = byggDeler(t.by.d, t.by.stil, t.km, mm, (x, y) => z(Math.round(((x / hx + 1) / 2) * gx), Math.round(((1 - y / hy) / 2) * gy)), 1.35, omriss(f), t.by.tak);
  }
  return { med: by?.med, alle: by?.alle, tak: by?.tak, deler: [flate((2 * R * 512) / 328, (2 * R * 512) / 328, -0.004, s, true), { pos: new Float32Array(pos), norm: new Float32Array(norm), uv: new Float32Array(uv), tekstur: farger }, ...(by?.deler ?? []), { ...trekanter(v, tr), farge: '#1b1c1a' }, flate(2 * (hx + e), 2 * (hy + e), topp, tegnRamme(1024, navn, { ...f, km: t.km }))] };
}
