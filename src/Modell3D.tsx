// Modellen av en ferdig vare, som kunden kan snu på varesiden
import { useEffect, useRef, useState } from 'react';
import { Vis3D, type Del } from './vis3d';

/** Runde flater får jevnt lys, mens kanter over 35 grader forblir skarpe */
function jevn({ v, t }: { v: number[]; t: number[] }, k: number): Pick<Del, 'pos' | 'norm'> {
  const n = t.length / 3, fl = new Float32Array(n * 3), rundt: number[][] = Array.from({ length: v.length / 3 }, () => []);
  for (let i = 0; i < n; i++) {
    const [a, b, c] = [t[i * 3] * 3, t[i * 3 + 1] * 3, t[i * 3 + 2] * 3], u = [0, 1, 2].map((j) => v[b + j] - v[a + j]), w = [0, 1, 2].map((j) => v[c + j] - v[a + j]);
    fl.set([u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], i * 3); for (const x of [a, b, c]) rundt[x / 3].push(i);
  }
  const len = Float32Array.from({ length: n }, (_, i) => Math.hypot(fl[i * 3], fl[i * 3 + 1], fl[i * 3 + 2]) || 1), pos = new Float32Array(t.length * 3), norm = new Float32Array(t.length * 3);
  t.forEach((p, i) => {
    const f = (i / 3) | 0, s = [0, 0, 0];
    for (const g of rundt[p]) if ((fl[f * 3] * fl[g * 3] + fl[f * 3 + 1] * fl[g * 3 + 1] + fl[f * 3 + 2] * fl[g * 3 + 2]) / len[f] / len[g] > 0.82) for (let j = 0; j < 3; j++) s[j] += fl[g * 3 + j];
    const l = Math.hypot(...s) || 1; for (let j = 0; j < 3; j++) { pos[i * 3 + j] = v[p * 3 + j] * k; norm[i * 3 + j] = s[j] / l; }
  });
  return { pos, norm };
}
export default function Modell3D({ fil, tittel }: { fil: string; tittel: string }) {
  const ref = useRef<HTMLCanvasElement>(null), [feil, setFeil] = useState(false), [klar, setKlar] = useState(false);
  useEffect(() => {
    let vis: Vis3D | undefined, slutt = false;
    fetch(fil).then((r) => (r.ok ? r.json() : Promise.reject(new Error()))).then((m: { farge: string; v: number[]; t: number[] }) => {
      if (slutt) return;
      let r = 0, hoy = 0; for (let i = 0; i < m.v.length; i += 3) { r = Math.max(r, Math.hypot(m.v[i], m.v[i + 1])); hoy = Math.max(hoy, m.v[i + 2]); }
      const v = m.v.map((x, i) => (i % 3 === 2 ? x - hoy / 2 : x)), l = ref.current!; l.width = 1400; l.height = 1050;
      vis = new Vis3D(l, true); vis.styr(); vis.sett([{ ...jevn({ v, t: m.t }, 1 / r), farge: m.farge }], 0.94); setKlar(true);
    }).catch(() => { if (!slutt) setFeil(true); });
    return () => { slutt = true; vis?.slutt(); };
  }, [fil]);
  return (
    <div className="relative w-full aspect-[4/3] overflow-hidden rounded-md bg-[linear-gradient(160deg,#e6e3dd,#bfbbb2)]">
      <canvas ref={ref} tabIndex={0} role="img" aria-label={`${tittel} i 3D. Dra for å snu den, eller bruk piltastene.`} className="absolute inset-0 size-full" />
      <span className="pointer-events-none absolute bottom-2.5 left-3 text-[14px] text-[#33362f]">{feil ? '3D-visningen kunne ikke åpnes.' : klar ? 'Dra for å snu den' : 'Henter modellen …'}</span>
    </div>
  );
}
