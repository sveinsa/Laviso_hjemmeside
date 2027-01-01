// Statusskilt der kunden skriver teksten og velger bakgrunn på begge sider.
import { useEffect, useMemo, useRef, useState, type FormEvent, type PointerEvent as Peker, type ReactNode } from 'react';
import { portoFor, prisdeler, rabattFor, type Bestilt, type Vare } from '../../delt/butikk';
import { lesStatus, MAKS_STATUS, STATUSIDEER, statusblekk, VINKLER, type Statusskilt, type Vinkel } from '../../delt/status';
import { butikk } from '../innhold';
import { Prisboks } from '../Prisboks';
import { lastSkrift, type Skrift } from './geometri';
import { somPng } from './png';
import { lagPanel, MINSTE_BOKSTAV, tegnStatusskilt, type Panel } from './status';

const hexFra = (v: Vare) => (n: string) => v.farger.find((f) => f.navn === n)?.hex ?? (n === 'Svart' ? '#1e1f1e' : '#f4f3ef');
function bakgrunn(l: HTMLCanvasElement) { const c = l.getContext('2d')!, g = c.createLinearGradient(0, 0, l.width, l.height); g.addColorStop(0, '#eceae6'); g.addColorStop(1, '#cfccc5'); c.fillStyle = g; c.fillRect(0, 0, l.width, l.height); return c; }
/** Skriver om skiltet er skrått eller flatt */
function merkelapp(c: CanvasRenderingContext2D, s: Statusskilt, b: number) { c.save(); c.fillStyle = '#33362f'; c.font = `600 ${Math.max(15, b * 0.026)}px "Hanken Grotesk Variable", sans-serif`; c.textBaseline = 'top'; c.fillText(s.vinkel === 'flat' ? 'Flat' : 'Skrå, 15 grader', b * 0.022, b * 0.018); c.restore(); }
/** Begge stillingene under hverandre */
function tegnBegge(l: HTMLCanvasElement, v: Vare, p: Panel, s: Statusskilt) { const c = bakgrunn(l), k = Math.min(l.width / 120, l.height / 96); [1, -1].forEach((x, i) => tegnStatusskilt(c, p, s, hexFra(v), x, l.width / 2, l.height / 2 + (i ? 1 : -1) * 22.5 * k, k)); merkelapp(c, s, l.width); }
async function les(v: Vare, b: Bestilt) { const s = lesStatus(b.skilt, v.farger); if (typeof s === 'string') throw new Error(s); return { s, p: lagPanel(s, await lastSkrift('rund')) }; }

export function Statusbilde({ v, b }: { v: Vare; b: Bestilt }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { les(v, b).then(({ s, p }) => { const l = ref.current; if (!l) return; l.width = 480; l.height = 360; tegnBegge(l, v, p, s); }).catch(() => {}); }, [v, b]);
  return <canvas ref={ref} role="img" aria-label="Statusskiltet ditt i begge stillinger" className="w-full aspect-[4/3] rounded bg-[#282b26]" />;
}
export async function lagFiler(v: Vare, b: Bestilt) {
  const { s, p } = await les(v, b); if (p.feil) throw new Error(p.feil);
  const { panel3mf } = await import('./fil3mf'), data = panel3mf(p, s); let bin = '';
  for (let i = 0; i < data.length; i += 8192) bin += String.fromCharCode(...data.subarray(i, i + 8192));
  const l = document.createElement('canvas'); l.width = 1000; l.height = 780; tegnBegge(l, v, p, s);
  return { fil: btoa(bin), bilde: somPng(l) };
}

/** Skiltet sett fra siden, festet på en vegg til venstre. Målene er fra konstruksjonen. */
function Snitt({ v }: { v: Vinkel }) {
  const d = v === 'skra' ? 8.9 : 0, t = (15 * Math.PI) / 180, skra = v === 'skra';
  return (
    <svg viewBox="-3 -21 46 42" className="h-24 w-full" aria-hidden="true">
      <rect x="-3" y="-21" width="3" height="42" fill="currentColor" opacity=".3" />
      <g transform={skra ? `rotate(${(-t * 180) / Math.PI} 0 -16.6)` : undefined}>
        <path d={`M0 -16.6 L${-d} 16.6 L1.6 16.6 L1.6 -16.6Z`} fill="#75797d" /><rect x="1.6" y="-17" width="5" height="34" rx="1.2" fill="#9a9ea2" /><rect x="6.5" y="-8" width="2.2" height="16" rx="1.1" fill="#b4b8bb" />
      </g>
      <path d={skra ? 'M15 -2 L32 -13' : 'M12 0 L32 0'} stroke="currentColor" strokeWidth="1.2" strokeDasharray="2.4 2" /><circle cx="35" cy={skra ? -15 : 0} r="2.6" fill="none" stroke="currentColor" strokeWidth="1.2" /><circle cx="35" cy={skra ? -15 : 0} r=".9" fill="currentColor" />
    </svg>
  );
}

export default function Statusbygger({ v, leggI, utgaver }: { v: Vare; leggI: (b: Bestilt) => void; utgaver: ReactNode }) {
  const [s, setS] = useState<Statusskilt>({ ...STATUSIDEER[0], vinkel: 'skra' });
  const [viser, setViser] = useState<0 | 1>(0); // siden som vises. Skyveren dekker den andre.
  const [skrift, setSkrift] = useState<Skrift>(), [lagt, setLagt] = useState(false);
  const lerret = useRef<HTMLCanvasElement>(null), plass = useRef(1), tegn = useRef(() => {}), drar = useRef<{ x: number; fra: number; flyttet: boolean } | null>(null);
  const klar = lesStatus(s, v.farger), panel = useMemo(() => skrift && lagPanel(s, skrift), [s, skrift]);
  const feil = typeof klar === 'string' ? klar : panel?.feil ?? '';
  const sett = (i: 0 | 1, d: { tekst?: string; bakgrunn?: string }) => { const b = <T,>(l: [T, T], x: T | undefined): [T, T] => (x === undefined ? l : i ? [l[0], x] : [x, l[1]]); setS((x) => ({ ...x, tekst: b(x.tekst, d.tekst), bakgrunn: b(x.bakgrunn, d.bakgrunn) })); setViser(i); setLagt(false); };

  useEffect(() => { lastSkrift('rund').then(setSkrift).catch(() => {}); }, []);
  tegn.current = () => { const l = lerret.current; if (!l || !panel) return; const c = bakgrunn(l); tegnStatusskilt(c, panel, s, hexFra(v), plass.current, l.width / 2, l.height * 0.52, l.width / 122); merkelapp(c, s, l.width); };
  useEffect(() => { const l = lerret.current!; l.width = 1400; l.height = 680; tegn.current(); }, [panel]);
  useEffect(() => {
    // Skyveren glir bort til den andre siden
    const til = viser ? -1 : 1, fra = plass.current, rolig = matchMedia('(prefers-reduced-motion: reduce)').matches; let id = 0, start = 0;
    if (fra === til) return;
    const steg = (t: number) => { start ||= t; const a = rolig ? 1 : Math.min(1, (t - start) / 320), m = 1 - (1 - a) ** 3; plass.current = fra + (til - fra) * m; tegn.current(); if (a < 1) id = requestAnimationFrame(steg); };
    id = requestAnimationFrame(steg); return () => cancelAnimationFrame(id);
  }, [viser]);
  const perMm = () => (lerret.current!.getBoundingClientRect().width / 122) * 22.85;
  const ned = (e: Peker<HTMLCanvasElement>) => { e.currentTarget.setPointerCapture(e.pointerId); drar.current = { x: e.clientX, fra: plass.current, flyttet: false }; };
  const flytt = (e: Peker) => { const d = drar.current; if (!d) return; const dx = e.clientX - d.x; if (Math.abs(dx) > 4) d.flyttet = true; if (d.flyttet) { plass.current = Math.max(-1, Math.min(1, d.fra + dx / perMm())); tegn.current(); } };
  const opp = () => {
    const d = drar.current; drar.current = null; if (!d) return;
    const ny: 0 | 1 = d.flyttet ? (plass.current > 0 ? 0 : 1) : viser ? 0 : 1;
    if (ny === viser) { plass.current = ny ? -1 : 1; tegn.current(); } else setViser(ny);
  };
  const send = (e: FormEvent) => { e.preventDefault(); if (typeof klar === 'string' || feil || !panel) return; leggI({ id: v.id, antall: 1, skilt: klar }); setLagt(true); };
  const rabatt = v.rabatt.map((r) => `${rabattFor(v, r.fra)} % fra ${r.fra} stk.`).join(', ');

  return (
    <div className="mt-6 grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-x-16 gap-y-6 items-start">
      <div className="min-w-0 sticky top-16 lg:top-24 z-10 -mx-5 md:mx-0 bg-[#1b1d1a] px-5 md:px-0 py-3 lg:py-0">
        <canvas ref={lerret} onPointerDown={ned} onPointerMove={flytt} onPointerUp={opp} onPointerCancel={opp} role="img" aria-label={`${s.vinkel === 'flat' ? 'Flatt' : 'Skrått'} statusskilt som viser ${s.tekst[viser].replace(/\n/g, ' ') || 'ingen tekst'}`} className="block w-full aspect-[1400/680] touch-pan-y cursor-pointer select-none rounded-md bg-[#dddad4]" />
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3 text-[15px]">
          <button type="button" onClick={() => setViser(viser ? 0 : 1)} className="min-h-10 cursor-pointer rounded-full border border-[#777b73] px-4 text-white hover:border-white">Skyv til den andre siden</button>
          <span>10,4 × 3,4 cm</span>
        </div>
        <p role="status" className={feil ? 'mt-1 text-[#ff8a7d]' : 'mt-1 text-[15px]'}>{feil || (panel && `Bokstavene blir ${panel.hoyde.map((h) => String(Math.round(h * 10) / 10).replace('.', ',')).join(' og ')} mm høye.`)}</p>
      </div>
      <form onSubmit={send} className="min-w-0">
        <h1 className="text-white text-[34px] md:text-[40px]">{v.tittel}</h1>
        {utgaver}
        <fieldset className="mt-7">
          <legend className="font-semibold text-white">Trenger du en idé?</legend>
          <div className="mt-2 flex flex-wrap gap-2">{STATUSIDEER.map((i) => { const pa = JSON.stringify(i) === JSON.stringify({ tekst: s.tekst, bakgrunn: s.bakgrunn }); return <button key={i.tekst.join()} type="button" aria-pressed={pa} onClick={() => { setS({ ...i, vinkel: s.vinkel }); setViser(0); setLagt(false); }} className={`rounded-md border px-4 py-2 cursor-pointer ${pa ? 'border-white bg-white text-black' : 'border-[#777b73] text-white hover:border-white'}`}>{i.tekst.join(' / ')}</button>; })}</div>
        </fieldset>
        {([0, 1] as const).map((i) => (
          <fieldset key={i} className="mt-8 border-t border-[#3a3d38] pt-5">
            <legend className="sr-only">{i ? 'Til høyre' : 'Til venstre'}</legend>
            <label className="block font-semibold text-white">{i ? 'Tekst til høyre' : 'Tekst til venstre'}
              <textarea value={s.tekst[i]} rows={2} maxLength={MAKS_STATUS} onFocus={() => setViser(i)} onChange={(e) => sett(i, { tekst: e.target.value })} className="mt-2 block w-full resize-none rounded-md border border-[#777b73] bg-[#262924] px-4 py-2.5 font-normal text-white" />
            </label>
            <p className="mt-4 font-semibold text-white" id={`bunn${i}`}>Bakgrunn: <span className="font-normal">{s.bakgrunn[i].toLowerCase()}</span></p>
            <div role="radiogroup" aria-labelledby={`bunn${i}`} className="mt-2 flex flex-wrap gap-2.5">
              {v.farger.map((f) => <label key={f.navn} title={f.navn} className={`size-11 cursor-pointer rounded-full border-2 p-[3px] has-focus-visible:outline-2 outline-offset-2 outline-white ${s.bakgrunn[i] === f.navn ? 'border-white' : 'border-transparent hover:border-[#777b73]'}`}><input type="radio" name={`bunn${i}`} className="sr-only" checked={s.bakgrunn[i] === f.navn} onChange={() => sett(i, { bakgrunn: f.navn })} aria-label={f.navn} /><span className="block size-full rounded-full border border-[#8d8f88]" style={{ background: f.hex }} /></label>)}
            </div>
            <p className="mt-2 text-[15px]">Teksten blir {statusblekk(s.bakgrunn[i]).toLowerCase()}.</p>
          </fieldset>
        ))}
        <fieldset className="mt-8 border-t border-[#3a3d38] pt-5">
          <legend className="sr-only">Vinkel</legend>
          <p className="font-semibold text-white">Skrått eller flatt</p>
          <div className="mt-2 grid grid-cols-2 gap-2.5">
            {VINKLER.map(([x, n, om]) => <label key={x} className={`cursor-pointer rounded-md border p-3 has-focus-visible:outline-2 outline-offset-2 outline-white ${s.vinkel === x ? 'border-white bg-white text-black' : 'border-[#777b73] text-white hover:border-white'}`}><input type="radio" name="vinkel" className="sr-only" checked={s.vinkel === x} onChange={() => { setS((y) => ({ ...y, vinkel: x })); setLagt(false); }} /><Snitt v={x} /><span className="mt-2 block font-semibold">{n}</span><span className="block text-[15px] leading-snug">{om}</span></label>)}
          </div>
        </fieldset>
        <p className="mt-6 text-[15px]">Teksten deles selv i opptil tre linjer, så den blir så stor som mulig. Du kan også bruke linjeskift. Bokstavene må være minst {MINSTE_BOKSTAV} mm høye for å bli tydelige i printen.</p>
        <Prisboks deler={prisdeler(v, { skilt: s })} frakt={portoFor(v, butikk).ore} til={rabatt ? [`Mengderabatt: ${rabatt}`] : []} />
        <div className="mt-6">
          {lagt ? <a href="#kurv" className="knapp fylt">Gå til handlekurven</a> : <button disabled={!!feil || !panel} className="knapp fylt disabled:opacity-50 disabled:cursor-default">Legg i handlekurven</button>}
          <p role="status" className="mt-3 min-h-7">{lagt && 'Lagt i handlekurven.'}</p>
        </div>
      </form>
    </div>
  );
}
