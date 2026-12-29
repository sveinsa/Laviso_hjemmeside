// Tegner skiltet på et lerret. Samme bilde vises i byggeren og sendes i ordrebekreftelsen.
import { ellipse, HODE, SKRUE, type P, type Skilt } from './geometri';

const lys = (hex: string, d: number) => `rgb(${[1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) + d)))).join()})`;

export function tegnSkilt(lerret: HTMLCanvasElement, s: Skilt, bunn: string, farge: string, bakside = false) {
  const c = lerret.getContext('2d')!, W = lerret.width, H = lerret.height;
  const m = Math.min(W / (s.b * 1.14), H / (s.h * 1.14), H / 62);
  c.setTransform(1, 0, 0, 1, 0, 0);
  const vegg = c.createLinearGradient(0, 0, W, H); vegg.addColorStop(0, '#d9d6cf'); vegg.addColorStop(1, '#b9b6ae');
  c.fillStyle = vegg; c.fillRect(0, 0, W, H);
  c.translate(W / 2, H / 2); c.scale(m, m);
  const sti = (...p: P[][]) => { c.beginPath(); for (const q of p) { q.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); } };
  const skygge = (f: string, uskarp: number, x: number, y: number) => { c.shadowColor = f; c.shadowBlur = uskarp * m; c.shadowOffsetX = x * m; c.shadowOffsetY = y * m; };
  sti(s.plate); skygge('rgba(0,0,0,.45)', 4, 1.4, 2.4); c.fillStyle = bunn; c.fill(); skygge('transparent', 0, 0, 0);
  const g = c.createLinearGradient(-s.b / 2, -s.h / 2, s.b / 2, s.h / 2); g.addColorStop(0, lys(bunn, 20)); g.addColorStop(1, lys(bunn, -12)); c.fillStyle = g; c.fill();
  c.save(); c.clip(); c.lineWidth = 1; c.strokeStyle = lys(bunn, 48); c.stroke(); c.restore();
  if (bakside) {
    for (const l of s.lommer) { c.fillStyle = lys(bunn, -28); c.fillRect(l.x, l.y, l.b, l.h); c.strokeStyle = lys(bunn, 60); c.lineWidth = 0.35; c.strokeRect(l.x, l.y, l.b, l.h); }
  } else {
    c.save(); skygge('rgba(0,0,0,.55)', 0.9, 0.5, 0.8); c.fillStyle = farge;
    sti(...s.relieff.flatMap((f) => [f.ytre, ...f.hull])); c.fill('evenodd'); c.restore();
    c.save(); c.clip('evenodd'); c.lineWidth = 0.35; c.strokeStyle = lys(farge, 45); c.stroke(); c.restore();
  }
  for (const [x, y] of s.skruer) {
    if (!bakside) { sti(ellipse(x, y, HODE, HODE)); const k = c.createLinearGradient(x - HODE, y - HODE, x + HODE, y + HODE); k.addColorStop(0, lys(bunn, -45)); k.addColorStop(1, lys(bunn, 40)); c.fillStyle = k; c.fill(); }
    sti(ellipse(x, y, SKRUE, SKRUE)); c.fillStyle = '#8b887f'; c.fill(); c.lineWidth = 0.2; c.strokeStyle = 'rgba(0,0,0,.5)'; c.stroke();
  }
}
