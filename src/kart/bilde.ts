// Setter sammen kartbildet som vises i handlekurven og sendes i ordrebekreftelsen.
import { tegnBrikker } from './terreng';
import { tegnTittel, tittelfelt } from './tittel';
import { dekker, halv, hjorner, omriss, type Utsnitt } from '../../delt/kart';
export const FLIS = 'https://cache.kartverket.no/v1/wmts/1.0.0/topo/default/webmercator/{z}/{y}/{x}.png';

const px = (lat: number, lon: number, z: number) => { const n = 256 * 2 ** z, f = (lat * Math.PI) / 180; return [((lon + 180) / 360) * n, ((1 - Math.log(Math.tan(f) + 1 / Math.cos(f)) / Math.PI) / 2) * n]; };
const hent = (z: number, x: number, y: number) => new Promise<HTMLImageElement>((ok, feil) => {
  const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => feil(new Error('Kartet kunne ikke hentes fra Kartverket. Prøv igjen om litt.'));
  i.src = FLIS.replace('{z}', `${z}`).replace('{x}', `${x}`).replace('{y}', `${y}`);
});
/** str er den lengste siden i bildepunkter */
export async function tegnKart(u: Utsnitt, str: number) {
  const h = hjorner(u), [hx, hy] = halv(u), B = Math.round(str * hx), H = Math.round(str * hy); let z = 5;
  while (z < 18 && px(h.s, h.o, z)[0] - px(h.s, h.v, z)[0] < B * 0.8) z++;
  const [x0, y0] = px(h.n, h.v, z), [x1, y1] = px(h.s, h.o, z), l = Object.assign(document.createElement('canvas'), { width: B, height: H }), c = l.getContext('2d')!;
  const kx = B / (x1 - x0), ky = H / (y1 - y0), jobb: Promise<void>[] = [], s = str / 100;
  const kant = () => { c.beginPath(); for (const [x, y] of omriss(u)) c.lineTo(B / 2 + (x * str) / 2, H / 2 - (y * str) / 2); c.closePath(); };
  c.fillStyle = '#ffffff'; c.fillRect(0, 0, B, H); c.save(); kant(); c.clip();
  // Er kartet dreid, hentes nok fliser til hele kvadratet rundt, og de dreies om midten
  const ytre = u.rot ? hjorner({ ...dekker(u), lat: u.lat, lon: u.lon }) : h, [fx0, fy0] = px(ytre.n, ytre.v, z), [fx1, fy1] = px(ytre.s, ytre.o, z);
  c.save(); if (u.rot) { c.translate(B / 2, H / 2); c.rotate((-u.rot * Math.PI) / 180); c.translate(-B / 2, -H / 2); }
  for (let x = Math.floor(fx0 / 256); x <= fx1 / 256; x++) for (let y = Math.floor(fy0 / 256); y <= fy1 / 256; y++)
    jobb.push(hent(z, x, y).then((i) => { c.drawImage(i, (x * 256 - x0) * kx, (y * 256 - y0) * ky, 256 * kx + 0.5, 256 * ky + 0.5); }));
  await Promise.all(jobb); c.restore();
  if (!u.brikker) { c.strokeStyle = '#1b1d1a'; c.lineWidth = 3 * s; kant(); c.stroke(); } c.restore();
  if (u.brikker) tegnTittel(c, str, u.b * 10, u.navn, u, u.stil !== 'sommer');
  if (u.brikker) tegnBrikker(c, str, u.brikker, '#ffffff', 1, tittelfelt(u.b * 10, u.navn, u), u.b * 10);
  if (str > 400) { c.font = `${2.4 * s}px sans-serif`; const t = '© Kartverket', b = c.measureText(t).width; if (u.plass === 'so') c.translate(b + 7.5 * s - B, 0); c.fillStyle = 'rgba(255,255,255,.85)'; c.fillRect(B - b - 5 * s, H - 5.4 * s, b + 2.5 * s, 3.6 * s); c.fillStyle = '#222'; c.fillText(t, B - b - 3.8 * s, H - 2.8 * s); }
  return l;
}
