// Feltet med tittel på puslespillet. Alle mål er i mm på det ferdige puslespillet.
import type { Plass, Tekststr, Utsnitt } from '../../delt/kart';
export type Tittel = Pick<Utsnitt, 'under' | 'plass' | 'tekst'>;
/** Med en 0,4 mm dyse må strekene være minst to strenger brede. Da må bokstavene være 5 mm høye i denne skriften. */
export const MINSTE_BOKSTAV = 5;
const HOYDE: Record<Tekststr, number> = { liten: 5, vanlig: 7.5, stor: 11 }, VERSAL = 0.697, KANT = 1.2, LUFT = 3.2, MARG = 8;
const skrift = (c: CanvasRenderingContext2D, mm: number, k: number) => { c.font = `800 ${(mm / VERSAL) * k}px "Hanken Grotesk Variable", sans-serif`; c.letterSpacing = `${(mm / VERSAL) * 0.045 * k}px`; };
let prove: CanvasRenderingContext2D;
/** Feltet fra øverste venstre hjørne, med linjene og høyden på de store bokstavene. null uten tekst. side er siden i puslespillet. */
export function tittelfelt(side: number, navn: string, t: Tittel) {
  const linjer = [[navn.trim().toUpperCase(), HOYDE[t.tekst ?? 'vanlig']], [(t.under ?? '').trim(), MINSTE_BOKSTAV]].filter(([s]) => s) as [string, number][];
  if (!linjer.length) return null;
  prove ??= document.createElement('canvas').getContext('2d')!;
  const bredde = (s: string, mm: number) => { skrift(prove, mm, 10); return prove.measureText(s).width / 10 - (mm / VERSAL) * 0.045; }, plass = side - 2 * (MARG + KANT + LUFT);
  let passer = true; const ut = linjer.map(([s, mm]) => { const b = bredde(s, mm), m = Math.max(MINSTE_BOKSTAV, Math.min(mm, (mm * plass) / b)); if (bredde(s, m) > plass + 0.01) passer = false; return { s, mm: m, b: bredde(s, m) }; });
  const b = Math.max(...ut.map((l) => l.b)) + 2 * (KANT + LUFT), h = ut.reduce((a, l) => a + l.mm, 0) + (ut.length - 1) * 3.4 + 2 * (KANT + LUFT), p: Plass = t.plass ?? 's';
  return { x: p.endsWith('v') ? MARG : p.endsWith('o') ? side - MARG - b : (side - b) / 2, y: p.startsWith('n') ? MARG : side - MARG - h, b, h, linjer: ut, passer, side: p.endsWith('v') ? 'left' : p.endsWith('o') ? 'right' : 'center' };
}
/** Tegner feltet på et bilde der puslespillet er px punkter bredt. Fargene er blant dem kartet printes i fra før. */
export function tegnTittel(c: CanvasRenderingContext2D, px: number, side: number, navn: string, t: Tittel, vinter: boolean) {
  const f = tittelfelt(side, navn, t); if (!f) return;
  const k = px / side, [bunn, blekk] = vinter ? ['#f3f2ee', '#2f6ea5'] : ['#cdbd98', '#1e1f1e'];
  c.save(); c.scale(k, k); c.fillStyle = blekk; c.beginPath(); c.roundRect(f.x, f.y, f.b, f.h, 3.5); c.fill(); c.fillStyle = bunn; c.beginPath(); c.roundRect(f.x + KANT, f.y + KANT, f.b - 2 * KANT, f.h - 2 * KANT, 3.5 - KANT); c.fill();
  c.fillStyle = blekk; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; let y = f.y + KANT + LUFT;
  for (const l of f.linjer) { y += l.mm; skrift(c, l.mm, 1); c.fillText(l.s, f.x + KANT + LUFT + ((f.b - 2 * (KANT + LUFT) - l.b) * (f.side === 'left' ? 0 : f.side === 'right' ? 1 : 0.5)), y); y += 3.4; }
  c.restore();
}
