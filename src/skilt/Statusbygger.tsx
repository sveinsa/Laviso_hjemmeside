// Figuren av statusskiltet, og feltene der kunden skriver teksten og velger bakgrunn selv.
import { useEffect, useMemo, useRef, useState, type PointerEvent as Peker } from 'react';
import type { Bestilt, Vare } from '../../delt/butikk';
import { lesStatus, MAKS_STATUS, STATUSIDEER, statusblekk, type Statusskilt, type Vinkel } from '../../delt/status';
import { lastSkrift, type Skrift } from './geometri';
import { somPng } from './png';
import { lagPanel, MINSTE_BOKSTAV } from './status';
import { B, egneLag, hent, HOYDE, panelFor, SISTE, STANDARD, tegnFigur, type Lag } from './statusfigur';

const hexFra = (v: Vare) => (n: string) => v.farger.find((f) => f.navn === n)?.hex ?? (n === 'Svart' ? '#1e1f1e' : '#f4f3ef');
function lesInn(v: Vare, b: Bestilt) { const s = lesStatus(b.skilt, v.farger); if (typeof s === 'string') throw new Error(s); return s; }

/** Lite bilde av skiltet. Uten egen tekst vises standardskiltet. */
export function Statusmini({ v, s, vinkel, nr = 0 }: { v: Vare; s?: Statusskilt; vinkel: Vinkel; nr?: 0 | 1 }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let av = false;
    Promise.all([s ? panelFor(s).then((p) => egneLag(p, s, hexFra(v))) : STANDARD, hent(vinkel, nr ? 0 : SISTE)]).then(([lag]) => { const l = ref.current; if (!l || av) return; l.width = 480; l.height = 360; tegnFigur(l.getContext('2d')!, vinkel, lag, nr ? -1 : 1, 0, 480, false); }).catch(() => {});
    return () => { av = true; };
  }, [v, s, vinkel, nr]);
  return <canvas ref={ref} className="block size-full bg-[#dcdbd7]" aria-hidden="true" />;
}
export function Statusbilde({ v, b }: { v: Vare; b: Bestilt }) {
  const s = useMemo(() => { try { return lesInn(v, b); } catch { return undefined; } }, [v, b]);
  return <span role="img" aria-label="Statusskiltet ditt" className="block w-full aspect-[4/3] overflow-hidden rounded">{s && <Statusmini v={v} s={s} vinkel={s.vinkel} />}</span>;
}
export async function lagFiler(v: Vare, b: Bestilt) {
  const s = lesInn(v, b), p = await panelFor(s); if (p.feil) throw new Error(p.feil);
  const { panel3mf } = await import('./fil3mf'), data = panel3mf(p, s); let bin = '';
  for (let i = 0; i < data.length; i += 8192) bin += String.fromCharCode(...data.subarray(i, i + 8192));
  await Promise.all([hent(s.vinkel, 0), hent(s.vinkel, SISTE)]);
  // Begge stillingene under hverandre
  const l = document.createElement('canvas'), c = l.getContext('2d')!, lag = egneLag(p, s, hexFra(v)); l.width = 800; l.height = 1200;
  tegnFigur(c, s.vinkel, lag, 1, 0); tegnFigur(c, s.vinkel, lag, -1, 600, 800, false);
  return { fil: btoa(bin), bilde: somPng(l) };
}

/** Skiltet med skyver. Skyveren går fram og tilbake et par ganger, til kunden tar over. */
export default function Statusfigur({ v, s, vinkel, side, sett, tekster, meld }: { v: Vare; s?: Statusskilt; vinkel: Vinkel; side: 0 | 1; sett: (n: 0 | 1) => void; tekster: [string, string]; meld?: (feil: string | null, hoyde?: [number, number]) => void }) {
  const [skrift, setSkrift] = useState<Skrift>(), [feil, setFeil] = useState(false);
  const lerret = useRef<HTMLCanvasElement>(null), plass = useRef(side ? -1 : 1), tegn = useRef(() => {}), egen = useRef(false), drar = useRef<{ x: number; y: number; fra: number; flyttet: boolean } | null>(null);
  const panel = useMemo(() => (s && skrift ? lagPanel(s, skrift) : undefined), [s, skrift]), lag: Lag | undefined = useMemo(() => (s ? panel && egneLag(panel, s, hexFra(v)) : STANDARD), [s, panel, v]);
  useEffect(() => { if (s && !skrift) lastSkrift('rund').then(setSkrift).catch(() => setFeil(true)); }, [s, skrift]);
  useEffect(() => { if (s) meld?.(panel ? panel.feil : null, panel?.hoyde); }, [panel]);
  tegn.current = () => { const c = lerret.current?.getContext('2d'); if (c && lag) tegnFigur(c, vinkel, lag, plass.current); };
  useEffect(() => { tegn.current(); }, [lag, vinkel]);
  useEffect(() => {
    let av = false; const nytt = () => { if (!av) tegn.current(); };
    // Endestillingene først, så resten av bevegelsen
    Promise.all([hent(vinkel, SISTE), hent(vinkel, 0)]).then(() => { nytt(); setFeil(false); for (let i = 1; i < SISTE; i++) hent(vinkel, i).then(nytt, () => {}); }).catch(() => { if (!av) setFeil(true); });
    document.fonts?.load('600 30px "Hanken Grotesk Variable"').then(nytt, () => {});
    return () => { av = true; };
  }, [vinkel]);
  useEffect(() => {
    const til = side ? -1 : 1, fra = plass.current, rolig = matchMedia('(prefers-reduced-motion: reduce)').matches; let id = 0, start = 0;
    if (fra === til) return;
    const steg = (t: number) => { start ||= t; const a = rolig ? 1 : Math.min(1, (t - start) / 480), m = a < 0.5 ? 2 * a * a : 1 - (2 - 2 * a) ** 2 / 2; plass.current = fra + (til - fra) * m; tegn.current(); if (a < 1) id = requestAnimationFrame(steg); };
    id = requestAnimationFrame(steg); return () => cancelAnimationFrame(id);
  }, [side]);
  // Viser hvordan skyveren virker, og stopper når kunden gjør noe
  const na = useRef(side); na.current = side;
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let n = 0; const stopp = () => { egen.current = true; clearInterval(t); }, t = window.setInterval(() => { if (egen.current || ++n > 4) return clearInterval(t); sett(na.current ? 0 : 1); }, 2400);
    addEventListener('pointerdown', stopp); addEventListener('keydown', stopp);
    return () => { clearInterval(t); removeEventListener('pointerdown', stopp); removeEventListener('keydown', stopp); };
  }, []);
  // Skyveren går på skrå i bildet: så langt, i andel av bredden, fra den ene siden til den andre
  const VEI = [0.183, 0.222], bevegelse = (dx: number, dy: number) => (2 * (dx * VEI[0] + dy * VEI[1])) / (lerret.current!.getBoundingClientRect().width * (VEI[0] ** 2 + VEI[1] ** 2));
  const ned = (e: Peker<HTMLCanvasElement>) => { e.currentTarget.setPointerCapture(e.pointerId); drar.current = { x: e.clientX, y: e.clientY, fra: plass.current, flyttet: false }; };
  const flytt = (e: Peker) => { const d = drar.current; if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; if (Math.hypot(dx, dy) > 4) d.flyttet = true; if (d.flyttet) { plass.current = Math.max(-1, Math.min(1, d.fra + bevegelse(dx, dy))); tegn.current(); } };
  const opp = () => { const d = drar.current; drar.current = null; if (!d) return; const ny: 0 | 1 = d.flyttet ? (plass.current > 0 ? 0 : 1) : side ? 0 : 1; if (ny === side) { plass.current = ny ? -1 : 1; tegn.current(); } else sett(ny); };
  return (
    <>
      <canvas ref={lerret} width={B} height={HOYDE} onPointerDown={ned} onPointerMove={flytt} onPointerUp={opp} onPointerCancel={opp} role="img" aria-label={`${vinkel === 'flat' ? 'Flatt' : 'Skrått'} statusskilt som viser «${tekster[side].replace(/\n/g, ' ') || 'ingen tekst'}»`} className="block w-full aspect-[4/3] touch-pan-y cursor-pointer select-none rounded-md bg-[#dcdbd7]" />
      {feil && <p role="alert" className="mt-2 text-[#ff8a7d]">Bildet av skiltet ble ikke lastet. Last siden på nytt.</p>}
    </>
  );
}

/** Tekst og bakgrunn på hver side */
export function Statusvalg({ v, s, sett, vis, feil, hoyde }: { v: Vare; s: Statusskilt; sett: (s: Statusskilt) => void; vis: (n: 0 | 1) => void; feil: string; hoyde?: [number, number] }) {
  const endre = (i: 0 | 1, d: { tekst?: string; bakgrunn?: string }) => { const b = (l: [string, string], x?: string): [string, string] => (x === undefined ? l : i ? [l[0], x] : [x, l[1]]); sett({ ...s, tekst: b(s.tekst, d.tekst), bakgrunn: b(s.bakgrunn, d.bakgrunn) }); vis(i); };
  return (
    <>
      <fieldset className="mt-6">
        <legend className="font-semibold text-white">Trenger du en idé?</legend>
        <div className="mt-2 flex flex-wrap gap-2">{STATUSIDEER.map((i) => { const pa = JSON.stringify([i.tekst, i.bakgrunn]) === JSON.stringify([s.tekst, s.bakgrunn]); return <button key={i.tekst.join()} type="button" aria-pressed={pa} onClick={() => { sett({ ...i, vinkel: s.vinkel }); vis(0); }} className={`rounded-md border px-4 py-2 cursor-pointer ${pa ? 'border-white bg-white text-black' : 'border-[#777b73] text-white hover:border-white'}`}>{i.tekst.join(' / ')}</button>; })}</div>
      </fieldset>
      {([0, 1] as const).map((i) => (
        <fieldset key={i} className="mt-6">
          <legend className="sr-only">{i ? 'Til høyre' : 'Til venstre'}</legend>
          <label className="block font-semibold text-white">{i ? 'Tekst til høyre' : 'Tekst til venstre'}
            <textarea value={s.tekst[i]} rows={2} maxLength={MAKS_STATUS} onFocus={() => vis(i)} onChange={(e) => endre(i, { tekst: e.target.value })} className="mt-2 block w-full resize-none rounded-md border border-[#777b73] bg-[#262924] px-4 py-2.5 font-normal text-white" />
          </label>
          <div role="radiogroup" aria-label={`Bakgrunn ${i ? 'til høyre' : 'til venstre'}`} className="mt-2.5 flex flex-wrap gap-1.5">
            {v.farger.map((f) => <label key={f.navn} title={f.navn} className={`size-10 cursor-pointer rounded-full border-2 p-[3px] has-focus-visible:outline-2 outline-offset-2 outline-white ${s.bakgrunn[i] === f.navn ? 'border-white' : 'border-transparent hover:border-[#777b73]'}`}><input type="radio" name={`bunn${i}`} className="sr-only" checked={s.bakgrunn[i] === f.navn} onChange={() => endre(i, { bakgrunn: f.navn })} aria-label={f.navn} /><span className="block size-full rounded-full border border-[#8d8f88]" style={{ background: f.hex }} /></label>)}
          </div>
          <p className="mt-1.5 text-[15px]">{s.bakgrunn[i]} bakgrunn, {statusblekk(s.bakgrunn[i]).toLowerCase()} tekst</p>
        </fieldset>
      ))}
      <p role="status" className={`mt-4 text-[15px] ${feil ? 'text-[#ff8a7d]' : ''}`}>{feil || `Teksten deles selv i opptil tre linjer, eller der du bruker linjeskift.${hoyde ? ` Bokstavene blir ${hoyde.map((h) => String(Math.round(h * 10) / 10).replace('.', ',')).join(' og ')} mm høye. Minste høyde er ${MINSTE_BOKSTAV} mm.` : ''}`}</p>
    </>
  );
}
