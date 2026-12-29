// Setter sammen kartbildet som vises i handlekurven og sendes i ordrebekreftelsen.
import { hjorner, type Utsnitt } from '../../delt/kart';
export const FLIS = 'https://cache.kartverket.no/v1/wmts/1.0.0/topo/default/webmercator/{z}/{y}/{x}.png';

const px = (lat: number, lon: number, z: number) => { const n = 256 * 2 ** z, f = (lat * Math.PI) / 180; return [((lon + 180) / 360) * n, ((1 - Math.log(Math.tan(f) + 1 / Math.cos(f)) / Math.PI) / 2) * n]; };
const hent = (z: number, x: number, y: number) => new Promise<HTMLImageElement>((ok, feil) => {
  const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => feil(new Error('Kartet kunne ikke hentes fra Kartverket. Prøv igjen om litt.'));
  i.src = FLIS.replace('{z}', `${z}`).replace('{x}', `${x}`).replace('{y}', `${y}`);
});
export async function tegnKart(u: Utsnitt, str: number) {
  const h = hjorner(u); let z = 5;
  while (z < 17 && px(h.s, h.o, z)[0] - px(h.s, h.v, z)[0] < str * 0.8) z++;
  const [x0, y0] = px(h.n, h.v, z), [x1, y1] = px(h.s, h.o, z), l = Object.assign(document.createElement('canvas'), { width: str, height: str }), c = l.getContext('2d')!;
  const kx = str / (x1 - x0), ky = str / (y1 - y0), jobb: Promise<void>[] = [];
  for (let x = Math.floor(x0 / 256); x <= x1 / 256; x++) for (let y = Math.floor(y0 / 256); y <= y1 / 256; y++)
    jobb.push(hent(z, x, y).then((i) => { c.drawImage(i, (x * 256 - x0) * kx, (y * 256 - y0) * ky, 256 * kx + 0.5, 256 * ky + 0.5); }));
  await Promise.all(jobb);
  const s = str / 100; c.strokeStyle = '#1b1d1a'; c.lineWidth = 3 * s; c.strokeRect(0, 0, str, str);
  if (str > 400) { c.font = `${2.4 * s}px sans-serif`; const t = '© Kartverket', b = c.measureText(t).width; c.fillStyle = 'rgba(255,255,255,.85)'; c.fillRect(str - b - 5 * s, str - 5.4 * s, b + 2.5 * s, 3.6 * s); c.fillStyle = '#222'; c.fillText(t, str - b - 3.8 * s, str - 2.8 * s); }
  return l;
}
