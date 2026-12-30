// Generator for fareskilt og forbudsskilt: velg motiv, størrelse, feste og underskilt, og se skiltet i 3D.
import { useDeferredValue, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Plus, X } from 'lucide-react';
import { finnValg, portoFor, prisdeler, type Bestilt, type Vare } from '../../delt/butikk';
import { erBla, erForbud, FAREBUNN, FAREFESTER, FAREGRUPPER, FAREIDEER, fareMaal, FAREMOTIV, FORBUDGRUPPER, lesFare, MAKS_UNDER, type Fareskilt } from '../../delt/fareskilt';
import { MAKS_TEGN, utenVeggfeste } from '../../delt/skilt';
import { butikk } from '../innhold';
import { Prisboks } from '../Prisboks';
import { Vis3D } from '../vis3d';
import { lagFareskilt, lagFast, lagUnderskilt, lastSkrift, type Flate, type Skrift } from './geometri';
import { flereDeler, tegnFlere, type Del2 } from './tegn';
import { ramme, Valg, valgt } from './Valg';

const hex = (v: Vare, navn: string, ellers: string) => v.farger.find((f) => f.navn === navn)?.hex ?? ellers;
const farger = (v: Vare, f: Pick<Fareskilt, 'motiv' | 'bunn'>) => [hex(v, 'Rød', '#c8281e'), erBla(f.motiv) ? hex(v, 'Blå', '#1f5fae') : f.bunn === 'gul' ? hex(v, 'Gul', '#f0c81d') : hex(v, 'Hvit', '#f4f3ef'), hex(v, 'Svart', '#1e1f1e')] as const;
/** Skiltet, og underskiltet når det er valgt */
function lagAlle(v: Vare, mm: number, f: Fareskilt, skrift?: Skrift): Del2[] {
  const fg = farger(v, f);
  if (skrift && f.under && f.fast) return [{ s: lagFast(mm, f, skrift), f: erBla(f.motiv) ? [fg[0], fg[1], hex(v, 'Hvit', '#f4f3ef')] as const : fg }];
  const under = skrift && lagUnderskilt(mm, f, skrift), lys = erBla(f.motiv) ? hex(v, 'Hvit', '#f4f3ef') : fg[1];
  return [{ s: lagFareskilt(mm, f), f: fg }, ...(under ? [{ s: under, f: [lys, fg[2], fg[2]] as const }] : [])];
}
async function les(v: Vare, b: Bestilt) { const mm = fareMaal(b.valg), f = lesFare(b.skilt); if (!mm || typeof f === 'string') throw new Error(typeof f === 'string' ? f : 'Velg størrelse på skiltet.'); return { f, alle: lagAlle(v, mm, f, f.under && await lastSkrift('moderne')) }; }

export function Farebilde({ v, b }: { v: Vare; b: Bestilt }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { les(v, b).then(({ alle }) => { const l = ref.current; if (!l) return; l.width = 360; l.height = 270; tegnFlere(l, alle); }).catch(() => {}); }, [v, b]);
  return <canvas ref={ref} role="img" aria-label="Skiltet ditt" className="w-full aspect-[4/3] rounded bg-[#282b26]" />;
}

export async function lagFiler(v: Vare, b: Bestilt) {
  const { f, alle } = await les(v, b), feil = alle.find((d) => d.s.feil)?.s.feil;
  if (feil) throw new Error(feil);
  const { pakk3mf } = await import('./fil3mf'), type = erForbud(f.motiv) ? 'Forbudsskilt' : 'Fareskilt', bunn = erBla(f.motiv) ? 'Blå' : FAREBUNN[f.bunn];
  const data = pakk3mf(type, [{ s: alle[0].s, tittel: type, deler: [['Plate, Rød', 1], [`Bunn, ${bunn}`, 2], f.fast && erBla(f.motiv) ? ['Tekst og kant, Hvit', 3] : ['Motiv, Svart', 3]] }, ...alle.slice(1).map((d) => ({ s: d.s, tittel: 'Underskilt', deler: [[`Plate, ${erBla(f.motiv) ? 'Hvit' : bunn}`, erBla(f.motiv) ? 4 : 2], ['Tekst og kant, Svart', 3], ['', 3]] as [string, number][] }))]); let bin = '';
  for (let i = 0; i < data.length; i += 8192) bin += String.fromCharCode(...data.subarray(i, i + 8192));
  const l = document.createElement('canvas'); l.width = 900; l.height = f.under ? 1000 : 860; tegnFlere(l, alle);
  return { fil: btoa(bin), bilde: l.toDataURL('image/png').split(',')[1] };
}

const sti = (fl: Flate[]) => fl.flatMap((x) => [x.ytre, ...x.hull]).map((q) => `M${q.map((p) => p.map((n) => n.toFixed(1)).join(' ')).join('L')}Z`).join('');
function Lite({ motiv, v }: { motiv: string; v: Vare }) {
  const f = farger(v, { motiv, bunn: motiv === '110_0' ? 'gul' : 'hvit' });
  const d = useMemo(() => { const s = lagFareskilt(100, { motiv, bunn: 'hvit', feste: 'uten' }); return [`M${s.plate.map((p) => p.map((n) => n.toFixed(1)).join(' ')).join('L')}Z`, sti(s.relieff), sti(s.aksent)]; }, [motiv]);
  return <svg viewBox="-51 -51 102 102" className="w-full h-full" aria-hidden="true">{d.map((x, i) => <path key={i} d={x} fill={f[i]} fillRule="evenodd" />)}</svg>;
}
/** Liten forhåndsvisning av en idé, med underskiltet fast */
function Ide({ v, ide, skrift }: { v: Vare; ide: (typeof FAREIDEER)[number]; skrift: Skrift }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { const l = ref.current!; l.width = 300; l.height = 330; tegnFlere(l, lagAlle(v, 100, { ...ide, bunn: 'hvit', feste: 'uten', fast: true }, skrift)); }, [v, ide, skrift]);
  return <canvas ref={ref} aria-hidden="true" className="w-full aspect-[10/11] rounded" />;
}
type Visning = '3d' | 'foran' | 'bak';

export default function Farebygger({ v, leggI }: { v: Vare; leggI: (b: Bestilt) => void }) {
  const [valg, setValg] = useState((v.valg.find((x) => x.navn === '15 cm') ?? v.valg[0])?.navn ?? '15 cm');
  const [f, setF] = useState<Fareskilt>({ motiv: '146_1', bunn: 'hvit', feste: 'uten' });
  const [visning, setVisning] = useState<Visning>('3d');
  const [utenGl, setUtenGl] = useState(false);
  const [lagt, setLagt] = useState(false);
  const lerret = useRef<HTMLCanvasElement>(null), lerret3d = useRef<HTMLCanvasElement>(null), vis = useRef<Vis3D>(null);
  const [skrift, setSkrift] = useState<Skrift>();
  const [linjer, setLinjer] = useState(['Vis hensyn']);
  const forbud = erForbud(f.motiv), mm = fareMaal(valg) ?? 150, sen = useDeferredValue(f), klar = lesFare(sen);
  // Mens kunden skriver, vises skiltet uten underskilt hvis teksten er tom eller ugyldig
  const alle = useMemo(() => lagAlle(v, mm, typeof klar === 'string' ? { ...sen, under: undefined } : klar, skrift), [v, mm, sen, skrift]);
  const skilt = alle[0].s, feil = typeof klar === 'string' ? klar : alle.find((d) => d.s.feil)?.s.feil ?? '';
  const sett = (d: Partial<Fareskilt>) => { setF((x) => ({ ...x, ...d })); setLagt(false); };

  /** Nytt motiv eller ny type. Teksten fra en idé hører til motivet og blir borte, mens egen tekst blir med videre. */
  const settMotiv = (d: Partial<Fareskilt>) => {
    if (d.motiv === f.motiv) return;
    const ide = !!f.under && FAREIDEER.some((i) => i.under.join('\n') === f.under!.join('\n'));
    if (ide) setLinjer(['Vis hensyn']);
    sett({ ...d, ...(ide && { under: undefined, fast: undefined }) });
  };
  const settUnder = (l: string[]) => { setLinjer(l); sett({ under: l }); };

  useEffect(() => { lastSkrift('moderne').then(setSkrift).catch(() => {}); }, []);
  useEffect(() => {
    try { vis.current = new Vis3D(lerret3d.current!, false); vis.current.styr(); } catch { setUtenGl(true); setVisning('foran'); }
    return () => { vis.current?.slutt(); vis.current = null; };
  }, []);
  useEffect(() => {
    // Større skilt fyller mer av bildet, så forskjellen på størrelsene synes
    const h = alle.reduce((n, d) => n + d.s.h, 0) + 6 * (alle.length - 1);
    if (visning === '3d') { const l = lerret3d.current!; l.width = 1400; l.height = 980; vis.current?.sett(flereDeler(alle), (h / 2) * 1.2 * Math.sqrt(200 / mm)); }
    else { const l = lerret.current!; l.width = 1400; l.height = 980; tegnFlere(l, alle, visning === 'bak'); }
  }, [alle, visning]);

  const send = (e: FormEvent) => { e.preventDefault(); const k = lesFare(f); if (typeof k === 'string' || feil) return; leggI({ id: v.id, valg, antall: 1, skilt: k }); setLagt(true); };
  const velgIde = (i: (typeof FAREIDEER)[number]) => { if (mm < 100) setValg('10 cm'); setLinjer(i.under); sett({ motiv: i.motiv, bunn: 'hvit', under: i.under, fast: true }); if (visning === 'bak') setVisning(utenGl ? 'foran' : '3d'); };
  const under = alle[1]?.s, cm = (n: number) => String(Math.round(n) / 10).replace('.', ',');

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
          <span className="text-right">{forbud && skilt.h === mm ? `${mm / 10} cm i diameter` : `${mm / 10} × ${cm(skilt.h)} cm`}{under && <span className="hidden sm:inline">, underskilt {cm(under.b)} × {cm(under.h)} cm</span>}</span>
        </div>
        <p role="status" className={feil ? 'mt-1 text-[#ff8a7d]' : 'sr-only'}>{feil || `${FAREMOTIV[f.motiv]}, ${valg}`}</p>
      </div>

      <form onSubmit={send} className="min-w-0">
        <h1 className="text-white text-[34px] md:text-[44px]">{v.tittel}</h1>
        {skrift && <fieldset className="mt-6">
          <legend className="font-semibold text-white">Trenger du en idé?</legend>
          <div className="mt-2 grid grid-cols-4 gap-2">
            {FAREIDEER.map((i) => <button key={i.motiv} type="button" onClick={() => velgIde(i)} aria-label={`${FAREMOTIV[i.motiv]}: ${i.under.join(' ')}`} aria-pressed={f.motiv === i.motiv && f.under?.join() === i.under.join()} className={`p-1 rounded-md border cursor-pointer ${f.motiv === i.motiv && f.under?.join() === i.under.join() ? 'border-white ring-1 ring-white' : 'border-[#4a4e46] hover:border-white'}`}><Ide v={v} ide={i} skrift={skrift} /></button>)}
          </div>
          <p className="mt-2 text-[15px]">Trykk på en idé, og endre teksten til din egen.</p>
        </fieldset>}
        <Valg navn="type" tittel="Type" valg={[['fare', 'Fareskilt'], ['forbud', 'Forbudsskilt']]} verdi={forbud ? 'forbud' : 'fare'} vis={(t, n) => (
          <span className="flex items-center gap-3 text-left"><span className="size-11 shrink-0"><Lite motiv={t === 'forbud' ? 'f-royk' : '156_0'} v={v} /></span><span>{n}<span className="block text-[14px] leading-snug opacity-75">{t === 'forbud' ? 'Rundt, sier hva som ikke er lov' : 'Trekantet, advarer om noe'}</span></span></span>
        )} sett={(t) => (t === 'forbud') !== forbud && settMotiv({ motiv: t === 'forbud' ? 'f-hund' : '146_1', bunn: 'hvit' })} />
        <Valg navn="str" tittel="Størrelse (bredde)" valg={v.valg.map((x) => [x.navn, x.navn] as [string, string])} verdi={valg} sett={(x) => { setValg(x); setLagt(false); if (fareMaal(x)! < 80 && !utenVeggfeste(f.feste)) sett({ feste: 'ring' }); }} />
        <fieldset className="mt-7">
          <legend className="font-semibold text-white">Motiv: <span className="font-normal">{FAREMOTIV[f.motiv]}</span></legend>
          <div className="mt-1 max-h-[430px] overflow-y-auto pr-1 pb-1">
            {Object.entries(forbud ? FORBUDGRUPPER : FAREGRUPPER).map(([g, m]) => (
              <div key={g} className="mt-3">
                <h2 className="text-[15px] tracking-normal font-normal">{g}</h2>
                <div className="mt-1.5 grid grid-cols-[repeat(auto-fill,minmax(78px,1fr))] gap-2 p-px">
                  {Object.entries(m).map(([id, n]) => (
                    <button key={id} type="button" title={n} aria-label={n} aria-pressed={f.motiv === id} onClick={() => settMotiv({ motiv: id, bunn: id === '110_0' ? 'gul' : f.motiv === '110_0' ? 'hvit' : f.bunn })} className={`h-[74px] p-1.5 rounded-md border cursor-pointer ${f.motiv === id ? 'border-white ring-1 ring-white bg-[#33372f]' : 'border-[#4a4e46] hover:border-white'}`}><Lite motiv={id} v={v} /></button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </fieldset>
        {!forbud && <Valg navn="bunn" tittel="Bunnfarge" valg={Object.entries(FAREBUNN) as [Fareskilt['bunn'], string][]} verdi={f.bunn} sett={(bunn) => sett({ bunn })} />}
        <fieldset className="mt-7">
          <legend className="font-semibold text-white">Underskilt</legend>
          <label className="mt-1 inline-flex items-center gap-2.5 min-h-11 cursor-pointer"><input type="checkbox" checked={!!f.under} onChange={(e) => sett({ under: e.target.checked ? linjer : undefined })} className="size-5 accent-gronn" /> Skilt under, med din tekst</label>
          {f.under && <>
            {f.under.map((l, i) => (
              <div key={i} className="mt-2 flex gap-2">
                <input value={l} maxLength={MAKS_TEGN} onChange={(e) => settUnder(f.under!.map((x, j) => (j === i ? e.target.value : x)))} aria-label={`Linje ${i + 1} på underskiltet`} placeholder={`Linje ${i + 1}`} className="min-w-0 grow rounded-md border border-[#777b73] bg-[#262924] px-3 min-h-12 text-white" />
                {f.under!.length > 1 && <button type="button" onClick={() => settUnder(f.under!.filter((_, j) => j !== i))} aria-label={`Fjern linje ${i + 1} på underskiltet`} className="shrink-0 w-10 grid place-items-center text-white cursor-pointer"><X size={19} /></button>}
              </div>
            ))}
            {f.under.length < MAKS_UNDER && <button type="button" onClick={() => settUnder([...f.under!, ''])} className="mt-2 inline-flex items-center gap-2 min-h-11 text-white underline underline-offset-4 cursor-pointer"><Plus size={18} /> Legg til linje</button>}
            <Valg navn="fast" tittel="Hvordan underskiltet sitter" valg={[['fast', 'Fast, i ett stykke'], ['lost', 'Løst, som egen del']]} verdi={f.fast ? 'fast' : 'lost'} sett={(x) => sett({ fast: x === 'fast' })} />
          </>}
        </fieldset>
        <fieldset className="mt-7">
          <legend className="font-semibold text-white">Bakside</legend>
          <label className="mt-1 inline-flex items-center gap-2.5 min-h-11 cursor-pointer"><input type="checkbox" checked={!!f.tosidig} onChange={(e) => { const tosidig = e.target.checked; sett({ tosidig, ...(tosidig && !utenVeggfeste(f.feste) && { feste: 'uten' }) }); }} className="size-5 accent-gronn" /> Tosidig, med samme motiv bak</label>
        </fieldset>
        <Valg navn="feste" tittel="Feste" valg={(Object.entries(FAREFESTER) as [Fareskilt['feste'], string][]).filter(([x]) => (!f.tosidig && mm >= 80) || utenVeggfeste(x)).map(([x, n]) => [x, f.tosidig && x === 'uten' ? 'Uten hull' : n])} verdi={f.feste} sett={(feste) => { sett({ feste, ...(feste === 'ring' && f.under && { fast: true }) }); if (feste === 'tape') setVisning('bak'); else if (visning === 'bak') setVisning(utenGl ? 'foran' : '3d'); }} />
        <p className="mt-2 text-[15px]">{f.feste === 'skruer' ? 'Forsenkede hull til 4 mm skruer med flatt hode. Skruer følger ikke med.' : f.feste === 'tape' ? 'Spor på baksiden til 19 mm bred, dobbeltsidig monteringstape på minst 1 mm. Tape følger ikke med.' : f.feste === 'ring' ? `Ett hull på ${mm < 80 ? 4 : 5} mm øverst. Selve nøkkelringen følger ikke med.${mm > 60 ? ' Størrelsen 6 cm passer best på et nøkkelknippe.' : ''}` : 'Uten hull og spor, til hylle eller egen montering.'}</p>

        {finnValg(v, valg) && <Prisboks deler={prisdeler(v, { valg, skilt: f })} frakt={portoFor(v, butikk, valg).ore} til={[]} />}
        <div className="mt-6">
          {lagt ? <a href="#kurv" className="knapp fylt">Gå til handlekurven</a> : <button disabled={!!feil} className="knapp fylt disabled:opacity-50 disabled:cursor-default">Legg i handlekurven</button>}
          <p role="status" className="mt-3 min-h-7">{lagt && 'Lagt i handlekurven.'}</p>
        </div>
      </form>
    </div>
  );
}
