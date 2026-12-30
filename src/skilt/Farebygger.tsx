// Fareskiltgeneratoren: velg motiv, størrelse, bunnfarge og feste, og se skiltet i 3D.
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { finnValg, portoFor, prisdeler, type Bestilt, type Vare } from '../../delt/butikk';
import { FAREBUNN, FAREFESTER, FAREGRUPPER, fareMaal, FAREMOTIV, lesFare, type Fareskilt } from '../../delt/fareskilt';
import { butikk } from '../innhold';
import { Prisboks } from '../Prisboks';
import { Vis3D } from '../vis3d';
import { lagFareskilt, type Flate, type Skilt } from './geometri';
import { skiltDeler, tegnSkilt } from './tegn';
import { ramme, Valg, valgt } from './Valg';

const hex = (v: Vare, navn: string, ellers: string) => v.farger.find((f) => f.navn === navn)?.hex ?? ellers;
const farger = (v: Vare, f: Fareskilt) => [hex(v, 'Rød', '#c8281e'), f.bunn === 'gul' ? hex(v, 'Gul', '#f0c81d') : hex(v, 'Hvit', '#f4f3ef'), hex(v, 'Svart', '#1e1f1e')] as const;
const les = (b: Bestilt) => { const s = fareMaal(b.valg), f = lesFare(b.skilt); return s && typeof f !== 'string' ? { s: lagFareskilt(s, f), f } : null; };

export function Farebilde({ v, b }: { v: Vare; b: Bestilt }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { const d = les(b), l = ref.current; if (!d || !l) return; l.width = 360; l.height = 270; tegnSkilt(l, d.s, ...farger(v, d.f)); }, [v, b]);
  return <canvas ref={ref} role="img" aria-label="Fareskiltet ditt" className="w-full aspect-[4/3] rounded bg-[#282b26]" />;
}

export async function lagFiler(v: Vare, b: Bestilt) {
  const d = les(b);
  if (!d) throw new Error('Velg motiv og størrelse på fareskiltet.');
  if (d.s.feil) throw new Error(d.s.feil);
  const { lag3mf } = await import('./fil3mf');
  const data = lag3mf(d.s, { bunn: 'Rød', farge: FAREBUNN[d.f.bunn], aksent: 'Svart' }, 'Fareskilt', ['Plate', 'Bunn', 'Motiv']); let bin = '';
  for (let i = 0; i < data.length; i += 8192) bin += String.fromCharCode(...data.subarray(i, i + 8192));
  const l = document.createElement('canvas'); l.width = 900; l.height = 790; tegnSkilt(l, d.s, ...farger(v, d.f));
  return { fil: btoa(bin), bilde: l.toDataURL('image/png').split(',')[1] };
}

const sti = (fl: Flate[]) => fl.flatMap((x) => [x.ytre, ...x.hull]).map((q) => `M${q.map((p) => p.map((n) => n.toFixed(1)).join(' ')).join('L')}Z`).join('');
function Lite({ motiv, f }: { motiv: string; f: readonly [string, string, string] }) {
  const d = useMemo(() => { const s = lagFareskilt(100, { motiv, bunn: 'hvit', feste: 'uten' }); return [`M${s.plate.map((p) => p.join(' ')).join('L')}Z`, sti(s.aksent)]; }, [motiv]);
  return <svg viewBox="-51 -45 102 90" className="w-full h-full" aria-hidden="true"><path d={d[0]} fill={f[0]} /><path d="M-34.4 33.3L34.4 33.3L0 -26.3Z" fill={f[1]} /><path d={d[1]} fill={f[2]} fillRule="evenodd" /></svg>;
}
type Visning = '3d' | 'foran' | 'bak';

export default function Farebygger({ v, leggI }: { v: Vare; leggI: (b: Bestilt) => void }) {
  const [valg, setValg] = useState((v.valg[1] ?? v.valg[0])?.navn ?? '15 cm');
  const [f, setF] = useState<Fareskilt>({ motiv: '146_1', bunn: 'hvit', feste: 'skruer' });
  const [visning, setVisning] = useState<Visning>('3d');
  const [utenGl, setUtenGl] = useState(false);
  const [lagt, setLagt] = useState(false);
  const lerret = useRef<HTMLCanvasElement>(null), lerret3d = useRef<HTMLCanvasElement>(null), vis = useRef<Vis3D>(null);
  const mm = fareMaal(valg) ?? 150, skilt = useMemo<Skilt>(() => lagFareskilt(mm, f), [mm, f]), fg = farger(v, f);
  const sett = (d: Partial<Fareskilt>) => { setF((x) => ({ ...x, ...d })); setLagt(false); };

  useEffect(() => {
    try { vis.current = new Vis3D(lerret3d.current!, false); vis.current.styr(); } catch { setUtenGl(true); setVisning('foran'); }
    return () => { vis.current?.slutt(); vis.current = null; };
  }, []);
  useEffect(() => {
    // Større skilt fyller mer av bildet, så forskjellen på størrelsene synes
    if (visning === '3d') { const l = lerret3d.current!; l.width = 1400; l.height = 980; vis.current?.sett(skiltDeler(skilt, ...fg), 105 * Math.sqrt(mm / 200)); }
    else { const l = lerret.current!; l.width = 1400; l.height = 980; tegnSkilt(l, skilt, ...fg, visning === 'bak'); }
  }, [skilt, visning, ...fg]);

  const send = (e: FormEvent) => { e.preventDefault(); if (skilt.feil) return; leggI({ id: v.id, valg, antall: 1, skilt: f }); setLagt(true); };
  const hoyde = (skilt.h / 10).toFixed(1).replace('.', ',');

  return (
    <div className="mt-6 grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-x-16 gap-y-6 items-start">
      <div className="min-w-0 sticky top-16 lg:top-24 z-10 -mx-5 md:mx-0 bg-[#1b1d1a] px-5 md:px-0 py-3 lg:py-0">
        <div className="relative mx-auto w-full h-[32svh] lg:h-auto lg:aspect-[10/7] rounded-md overflow-hidden bg-[linear-gradient(135deg,#d9d6cf,#b5b2aa)]">
          <canvas ref={lerret3d} tabIndex={visning === '3d' ? 0 : -1} role="img" aria-label="Fareskiltet i 3D. Dra for å snu det, eller bruk piltastene." className={`absolute inset-0 size-full object-contain ${visning === '3d' ? '' : 'invisible'}`} />
          <canvas ref={lerret} role="img" aria-label={`Fareskiltet sett ${visning === 'bak' ? 'bakfra' : 'forfra'}`} className={`absolute inset-0 size-full object-contain ${visning === '3d' ? 'invisible' : ''}`} />
          {visning === '3d' && <span className="absolute left-3 bottom-2.5 text-[14px] text-[#33362f] pointer-events-none">Dra for å snu skiltet</span>}
        </div>
        <div className="mt-2.5 flex items-center justify-between gap-3 text-[15px]">
          <div role="group" aria-label="Visning" className="flex gap-1.5">
            {([['3d', '3D'], ['foran', 'Forfra'], ['bak', 'Bakfra']] as const).filter(([x]) => x !== '3d' || !utenGl).map(([x, n]) => <button key={x} type="button" aria-pressed={visning === x} onClick={() => setVisning(x)} className={`rounded-full border px-3.5 min-h-9 cursor-pointer ${visning === x ? valgt : ramme}`}>{n}</button>)}
          </div>
          <span className="text-right">{mm / 10} × {hoyde} cm<span className="hidden sm:inline">, 3 mm tykt</span></span>
        </div>
        <p role="status" className={skilt.feil ? 'mt-1 text-[#ff8a7d]' : 'sr-only'}>{skilt.feil || `${FAREMOTIV[f.motiv]}, ${valg}`}</p>
      </div>

      <form onSubmit={send} className="min-w-0">
        <h1 className="text-white text-[34px] md:text-[44px]">{v.tittel}</h1>
        <Valg navn="str" tittel="Størrelse (bredde)" valg={v.valg.map((x) => [x.navn, x.navn] as [string, string])} verdi={valg} sett={(x) => { setValg(x); setLagt(false); }} />
        <fieldset className="mt-7">
          <legend className="font-semibold text-white">Motiv: <span className="font-normal">{FAREMOTIV[f.motiv]}</span></legend>
          <div className="mt-1 max-h-[430px] overflow-y-auto pr-1 pb-1">
            {Object.entries(FAREGRUPPER).map(([g, m]) => (
              <div key={g} className="mt-3">
                <h2 className="text-[15px] tracking-normal font-normal">{g}</h2>
                <div className="mt-1.5 grid grid-cols-[repeat(auto-fill,minmax(78px,1fr))] gap-2 p-px">
                  {Object.entries(m).map(([id, n]) => (
                    <button key={id} type="button" title={n} aria-label={n} aria-pressed={f.motiv === id} onClick={() => sett({ motiv: id, bunn: id === '110_0' ? 'gul' : f.motiv === '110_0' ? 'hvit' : f.bunn })} className={`h-[74px] p-1.5 rounded-md border cursor-pointer ${f.motiv === id ? 'border-white ring-1 ring-white bg-[#33372f]' : 'border-[#4a4e46] hover:border-white'}`}><Lite motiv={id} f={fg} /></button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </fieldset>
        <Valg navn="bunn" tittel="Bunnfarge" valg={Object.entries(FAREBUNN) as [Fareskilt['bunn'], string][]} verdi={f.bunn} sett={(bunn) => sett({ bunn })} />
        <Valg navn="feste" tittel="Feste" valg={Object.entries(FAREFESTER) as [Fareskilt['feste'], string][]} verdi={f.feste} sett={(feste) => { sett({ feste }); if (feste === 'tape') setVisning('bak'); else if (visning === 'bak') setVisning(utenGl ? 'foran' : '3d'); }} />
        <p className="mt-2 text-[15px]">{f.feste === 'skruer' ? 'Tre forsenkede hull til 4 mm skruer med flatt hode. Skruer følger ikke med.' : f.feste === 'tape' ? 'Spor på baksiden til 19 mm bred, dobbeltsidig monteringstape på minst 1 mm. Tape følger ikke med.' : 'Uten hull og spor, til hylle eller egen montering.'}</p>

        {finnValg(v, valg) && <Prisboks deler={prisdeler(v, { valg, skilt: f })} frakt={portoFor(v, butikk, valg).ore} til={[]} />}
        <div className="mt-6">
          {lagt ? <a href="#kurv" className="knapp fylt">Gå til handlekurven</a> : <button disabled={!!skilt.feil} className="knapp fylt disabled:opacity-50 disabled:cursor-default">Legg i handlekurven</button>}
          <p role="status" className="mt-3 min-h-7">{lagt && 'Lagt i handlekurven.'}</p>
        </div>
      </form>
    </div>
  );
}
