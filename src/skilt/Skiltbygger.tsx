import { useDeferredValue, useEffect, useRef, useState, type FormEvent } from 'react';
import { somPng } from './png';
import { Camera, Plus, Upload, X } from 'lucide-react';
import { finnValg, prisdeler, portoFor, regnUt, type Bestilt, type Vare } from '../../delt/butikk';
import { FESTER, FORMER, gyldigMaal, KUNST, lesMaal, lesUtforming, MAKS_LINJER, MAKS_MAAL, MAKS_TEGN, MIN_B, MIN_H, PLASSER, ringPasser, SKRIFTER, skiltmaal, STILER, utenVeggfeste, type Utforming } from '../../delt/skilt';
import { butikk } from '../innhold';
import { Prisboks } from '../Prisboks';
import { Vis3D } from '../vis3d';
import { finnOmriss, lesBilde, type Raster } from './bilde';
import { lagSkilt, lastSkrift, type Skilt } from './geometri';
import kunst from './kunst.json';
import symboler from './symboler.json';
import { skiltDeler, tegnSkilt } from './tegn';
import { ramme, Valg, valgt } from './Valg';

const hex = (v: Vare, navn: string) => v.farger.find((f) => f.navn === navn)?.hex ?? '#888888';
const farger = (v: Vare, u: Utforming) => [hex(v, u.bunn), hex(v, u.farge), hex(v, u.aksent)] as const;
const lerretFor = (l: HTMLCanvasElement, m: { b: number; h: number }, bredde: number) => { l.width = bredde; l.height = Math.round(bredde * Math.min(1, Math.max(0.5, m.h / m.b))); };

/** Lite bilde av skiltet, til handlekurven */
export function Skiltbilde({ v, b }: { v: Vare; b: Bestilt }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const m = lesMaal(b.valg ?? ''), u = lesUtforming(b.skilt, v.farger);
    if (!m || typeof u === 'string') return;
    lastSkrift(u.skrift).then((s) => { const l = ref.current; if (!l) return; l.width = 360; l.height = 270; tegnSkilt(l, lagSkilt(m.b, m.h, u, s), ...farger(v, u)); });
  }, [v, b]);
  return <canvas ref={ref} role="img" aria-label="Skiltet ditt" className="w-full aspect-[4/3] rounded bg-[#282b26]" />;
}

/** Lager 3MF-filen og bildet som følger bestillingen */
export async function lagFiler(v: Vare, b: Bestilt) {
  const m = lesMaal(b.valg ?? ''), u = lesUtforming(b.skilt, v.farger);
  if (!m || typeof u === 'string') throw new Error(typeof u === 'string' ? u : 'Velg størrelse på skiltet.');
  const s = lagSkilt(m.b, m.h, u, await lastSkrift(u.skrift));
  if (s.feil) throw new Error(s.feil);
  const { lag3mf } = await import('./fil3mf');
  const data = lag3mf(s, u); let bin = '';
  for (let i = 0; i < data.length; i += 8192) bin += String.fromCharCode(...data.subarray(i, i + 8192));
  const l = document.createElement('canvas'); lerretFor(l, m, 900); tegnSkilt(l, s, ...farger(v, u));
  return { fil: btoa(bin), bilde: somPng(l) };
}

function Farger({ navn, tittel, v, verdi, sett }: { navn: string; tittel: string; v: Vare; verdi: string; sett: (f: string) => void }) {
  return (
    <fieldset className="mt-7">
      <legend className="font-semibold text-white">{tittel}: <span className="font-normal">{verdi.toLowerCase()}</span></legend>
      <div className="mt-2 flex flex-wrap gap-2.5">
        {v.farger.map((f) => (
          <label key={f.navn} title={f.navn} className={`size-11 rounded-full cursor-pointer border-2 outline-white outline-offset-3 has-focus-visible:outline-2 ${f.navn === verdi ? 'border-white ring-2 ring-white ring-offset-3 ring-offset-[#1b1d1a]' : 'border-[#777b73]'}`} style={{ background: f.hex }}>
            <input type="radio" name={navn} className="sr-only" checked={f.navn === verdi} onChange={() => sett(f.navn)} aria-label={f.navn} />
          </label>
        ))}
      </div>
    </fieldset>
  );
}
const Symbol = ({ id }: { id: string }) => (
  <svg viewBox="0 0 960 960" className="size-7" aria-hidden="true"><path fill="currentColor" d={(symboler as unknown as Record<string, { p: number[][][] }>)[id].p.map((p) => `M${p.map((q) => q.join(' ')).join('L')}Z`).join('')} /></svg>
);

const sti = (p: number[][][]) => p.map((q) => `M${q.map((x) => x.join(' ')).join('L')}Z`).join('');
const motiver = kunst as unknown as Record<string, { b: number; h: number; p: number[][][]; a: number[][][] }>;
const Motiv = ({ id, aksent }: { id: string; aksent: string }) => { const m = motiver[id]; return <svg viewBox={`-6 -6 ${m.b + 12} ${m.h + 12}`} className="w-full h-full" aria-hidden="true"><path fill="currentColor" fillRule="evenodd" d={sti(m.p)} /><path fill={aksent} fillRule="evenodd" d={sti(m.a)} /></svg>; };
type Visning = '3d' | 'foran' | 'bak';

export default function Skiltbygger({ v, leggI }: { v: Vare; leggI: (b: Bestilt) => void }) {
  const [mal, setMal] = useState(lesMaal((v.valg[2] ?? v.valg[0])?.navn ?? '') ?? { b: 160, h: 110 });
  const [egen, setEgen] = useState(false);
  const [u, setU] = useState<Utforming>({
    form: 'rektangel', skrift: 'moderne', stil: 'opphoyd', bunn: v.farger[0]?.navn ?? '', farge: v.farger[1]?.navn ?? '', aksent: v.farger.find((f) => f.navn === 'Gul')?.navn ?? v.farger[1]?.navn ?? '',
    kant: true, feste: 'skruer', symbol: 'kunst-hytte', plass: 'over', linjer: [{ t: 'Familien', s: 'liten' }, { t: 'Nordmann', s: 'vanlig' }],
  });
  const [raster, setRaster] = useState<Raster>();
  const [terskel, setTerskel] = useState(0.5);
  const [tykkelse, setTykkelse] = useState(2);
  const [snu, setSnu] = useState(false);
  const [bildefeil, setBildefeil] = useState('');
  const [visning, setVisning] = useState<Visning>('3d');
  const [utenGl, setUtenGl] = useState(false);
  const [skilt, setSkilt] = useState<Skilt>();
  const [feil, setFeil] = useState('');
  const [lagt, setLagt] = useState(false);
  const lerret = useRef<HTMLCanvasElement>(null), lerret3d = useRef<HTMLCanvasElement>(null), vis = useRef<Vis3D>(null);
  const valg = skiltmaal(mal.b, mal.h), ok = gyldigMaal(mal), harKunst = u.symbol.startsWith('kunst-');
  const sett = (d: Partial<Utforming>) => { setU((x) => ({ ...x, ...d })); setLagt(false); };
  const sen = useDeferredValue(u);
  // Blir skiltet større, forsvinner valget om nøkkelring
  useEffect(() => { if (ok && u.feste === 'ring' && !ringPasser(mal)) sett({ feste: u.tosidig ? 'uten' : 'skruer' }); }, [valg, ok]);

  useEffect(() => {
    if (!raster) return;
    const t = setTimeout(() => {
      try { const bilde = finnOmriss(raster, terskel, snu, tykkelse); setBildefeil(''); setU((x) => ({ ...x, symbol: 'eget', bilde })); } catch (e) { setBildefeil((e as Error).message); }
      setLagt(false);
    }, 60);
    return () => clearTimeout(t);
  }, [raster, terskel, snu, tykkelse]);

  useEffect(() => {
    let av = false;
    if (!ok) { setFeil(`Skiltet kan være fra ${MIN_B} × ${MIN_H} mm til ${MAKS_MAAL} × ${MAKS_MAAL} mm.`); return; }
    const klar = lesUtforming(sen, v.farger);
    if (typeof klar === 'string') { setFeil(klar); return; }
    lastSkrift(klar.skrift).then((s) => { if (av) return; const ny = lagSkilt(mal.b, mal.h, klar, s); setSkilt(ny); setFeil(ny.feil); }).catch(() => !av && setFeil('Skriften kunne ikke lastes. Last siden på nytt.'));
    return () => { av = true; };
  }, [sen, valg, ok]);

  useEffect(() => {
    try { vis.current = new Vis3D(lerret3d.current!, false); vis.current.styr(); } catch { setUtenGl(true); setVisning('foran'); }
    return () => { vis.current?.slutt(); vis.current = null; };
  }, []);
  useEffect(() => {
    if (!skilt) return;
    if (visning === '3d') { const l = lerret3d.current!; l.width = 1400; l.height = 980; vis.current?.sett(skiltDeler(skilt, ...farger(v, u)), Math.max(skilt.b / 2 / 1.43, skilt.h / 2, 34) * 1.2); }
    else { lerretFor(lerret.current!, skilt, 1400); tegnSkilt(lerret.current!, skilt, ...farger(v, u), visning === 'bak'); }
  }, [skilt, visning, u.bunn, u.farge, u.aksent]);

  const aapne = async (fil: File | undefined, skisse: boolean) => {
    if (!fil) return;
    setBildefeil('');
    try { const r = await lesBilde(fil, skisse); setTerskel(r.terskel); setSnu(false); setTykkelse(2); setRaster(r); } catch (e) { setBildefeil((e as Error).message); }
  };
  // Brede motiver får best plass over teksten når skiltet er høyt nok
  const velgMotiv = (symbol: string) => sett({ symbol, ...(symbol && u.plass !== 'under' && { plass: mal.h / mal.b > 0.5 ? 'over' : u.plass === 'over' ? 'venstre' : u.plass }) });
  const send = (e: FormEvent) => {
    e.preventDefault();
    const klar = lesUtforming(u, v.farger);
    if (typeof klar === 'string') return setFeil(klar);
    if (feil || !ok) return;
    leggI({ id: v.id, valg, antall: 1, skilt: klar }); setLagt(true);
  };
  const linje = (i: number, d: Partial<Utforming['linjer'][number]>) => sett({ linjer: u.linjer.map((l, j) => (j === i ? { ...l, ...d } : l)) });
  const settMaal = (d: Partial<typeof mal>) => { setMal((m) => ({ ...m, ...d })); setLagt(false); };
  const inn = 'rounded-md border border-[#777b73] bg-[#262924] px-3 min-h-12 text-white';

  return (
    <div className="mt-6 grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-x-16 gap-y-6 items-start">
      <div className="min-w-0 sticky top-16 lg:top-24 z-10 -mx-5 md:mx-0 bg-[#1b1d1a] px-5 md:px-0 py-3 lg:py-0">
        <div className="relative mx-auto w-full h-[32svh] lg:h-auto lg:aspect-[10/7] rounded-md overflow-hidden bg-[linear-gradient(135deg,#d9d6cf,#b5b2aa)]">
          <canvas ref={lerret3d} tabIndex={visning === '3d' ? 0 : -1} role="img" aria-label="Skiltet i 3D. Dra for å snu det, eller bruk piltastene." className={`absolute inset-0 size-full object-contain ${visning === '3d' ? '' : 'invisible'}`} />
          <canvas ref={lerret} role="img" aria-label={`Skiltet sett ${visning === 'bak' ? 'bakfra' : 'forfra'}`} className={`absolute inset-0 size-full object-contain ${visning === '3d' ? 'invisible' : ''}`} />
          {visning === '3d' && <span className="absolute left-3 bottom-2.5 text-[14px] text-[#33362f] pointer-events-none">Dra for å snu skiltet</span>}
        </div>
        <div className="mt-2.5 flex items-center justify-between gap-3 text-[15px]">
          <div role="group" aria-label="Visning" className="flex gap-1.5">
            {([['3d', '3D'], ['foran', 'Forfra'], ['bak', 'Bakfra']] as const).filter(([x]) => x !== '3d' || !utenGl).map(([x, n]) => <button key={x} type="button" aria-pressed={visning === x} onClick={() => setVisning(x)} className={`rounded-full border px-3.5 min-h-9 cursor-pointer ${visning === x ? valgt : ramme}`}>{n}</button>)}
          </div>
          <span className="text-right whitespace-nowrap">{valg}<span className="hidden sm:inline">, {u.stil === 'innfelt' ? 3 : 4} mm tykt</span></span>
        </div>
        <p role="status" className={feil ? 'mt-1 text-[#ff8a7d]' : 'sr-only'}>{feil || 'Skiltet kan printes.'}</p>
      </div>

      <form onSubmit={send} className="min-w-0">
        <h1 className="text-white text-[34px] md:text-[44px]">{v.tittel}</h1>

        <Valg navn="str" tittel="Størrelse" valg={[...v.valg.map((x) => [x.navn, x.navn] as [string, string]), ['egen', 'Egne mål']]} verdi={egen ? 'egen' : valg} sett={(x) => { setEgen(x === 'egen'); if (x !== 'egen') settMaal(lesMaal(x)!); }} />
        {egen && (
          <div className="mt-3 flex items-end gap-3">
            {([['b', 'Bredde', MIN_B], ['h', 'Høyde', MIN_H]] as const).map(([k, n, min]) => (
              <label key={k} className="block">{n} (mm)<input type="number" inputMode="numeric" min={min} max={MAKS_MAAL} step={1} value={mal[k] || ''} onChange={(e) => settMaal({ [k]: Math.round(Number(e.target.value)) })} className={`${inn} mt-1 block w-28`} /></label>
            ))}
            <span className="pb-3 text-[15px]">Opptil 20 × 20 cm</span>
          </div>
        )}

        <fieldset className="mt-7">
          <legend className="font-semibold text-white">Tekst</legend>
          {u.linjer.map((l, i) => (
            <div key={i} className="mt-2 flex gap-2">
              <input value={l.t} maxLength={MAKS_TEGN} onChange={(e) => linje(i, { t: e.target.value })} aria-label={`Linje ${i + 1}`} placeholder={`Linje ${i + 1}`} className={`${inn} min-w-0 grow`} />
              <select value={l.s} onChange={(e) => linje(i, { s: e.target.value as 'vanlig' })} aria-label={`Størrelse på linje ${i + 1}`} className={`${inn} cursor-pointer`}>
                <option value="liten">Liten</option><option value="vanlig">Vanlig</option><option value="stor">Stor</option>
              </select>
              <button type="button" onClick={() => sett({ linjer: u.linjer.filter((_, j) => j !== i) })} aria-label={`Fjern linje ${i + 1}`} className="shrink-0 w-10 grid place-items-center text-white cursor-pointer"><X size={19} /></button>
            </div>
          ))}
          {u.linjer.length < MAKS_LINJER && <button type="button" onClick={() => sett({ linjer: [...u.linjer, { t: '', s: 'liten' }] })} className="mt-3 inline-flex items-center gap-2 min-h-11 text-white underline underline-offset-4 cursor-pointer"><Plus size={18} /> Legg til linje</button>}
          <span className="ml-3 text-[15px]">{u.linjer.length} av {MAKS_LINJER} linjer</span>
        </fieldset>
        {u.linjer.length > 0 && <Valg navn="skrift" tittel="Skrift" valg={Object.entries(SKRIFTER) as [Utforming['skrift'], string][]} verdi={u.skrift} sett={(skrift) => sett({ skrift })} />}
        <Valg navn="stil" tittel="Tekst og motiv" valg={(Object.entries(STILER) as [Utforming['stil'], string][]).filter(([x]) => !u.tosidig || x === 'innfelt')} verdi={u.stil} sett={(stil) => sett({ stil })} />
        <p className="mt-2 text-[15px]">{u.stil === 'opphoyd' ? 'Står 1 mm opp fra platen, og kan kjennes med fingeren.' : 'Ligger i flukt med platen, så skiltet er glatt og lett å tørke av.'}{u.tosidig && ' Tosidige skilt lages bare slik.'}</p>
        <label className="mt-2 inline-flex items-center gap-2.5 min-h-11 cursor-pointer"><input type="checkbox" checked={!!u.tosidig} onChange={(e) => { const tosidig = e.target.checked; sett({ tosidig, ...(tosidig && { stil: 'innfelt', ...(!utenVeggfeste(u.feste) && { feste: 'uten' }) }) }); }} className="size-5 accent-gronn" /> Tosidig, med samme tekst og motiv bak</label>

        <fieldset className="mt-7">
          <legend className="font-semibold text-white">Motiv</legend>
          <div className="mt-2 grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4 gap-2 max-h-[318px] overflow-y-auto pr-1 py-1">
            <button type="button" aria-pressed={!u.symbol} onClick={() => velgMotiv('')} className={`h-[74px] rounded-md border text-[15px] cursor-pointer ${!u.symbol ? 'border-white text-white ring-1 ring-white' : ramme}`}>Uten motiv</button>
            {Object.entries(KUNST).map(([id, n]) => (
              <button key={id} type="button" title={n} aria-label={n} aria-pressed={u.symbol === `kunst-${id}`} onClick={() => velgMotiv(`kunst-${id}`)} className={`h-[74px] p-2 rounded-md border cursor-pointer text-white ${u.symbol === `kunst-${id}` ? 'border-white ring-1 ring-white bg-[#33372f]' : 'border-[#4a4e46] hover:border-white'}`}><Motiv id={id} aksent={hex(v, u.aksent)} /></button>
            ))}
          </div>
          <details className="mt-3" open={!!u.symbol && !harKunst && u.symbol !== 'eget'}>
            <summary className="min-h-11 inline-flex items-center text-white underline underline-offset-4 cursor-pointer">Enkle symboler</summary>
            <div className="mt-1 grid grid-cols-[repeat(auto-fill,minmax(48px,1fr))] gap-1.5 max-h-[216px] overflow-y-auto pr-1 py-1">
              {Object.entries(symboler).map(([id, s]) => (
                <button key={id} type="button" title={s.navn} aria-label={s.navn} aria-pressed={u.symbol === id} onClick={() => velgMotiv(id)} className={`h-12 grid place-items-center rounded-md border cursor-pointer ${u.symbol === id ? valgt : ramme}`}><svg viewBox="0 0 960 960" className="size-7" aria-hidden="true"><path fill="currentColor" d={sti(s.p as number[][][])} /></svg></button>
              ))}
            </div>
          </details>
        </fieldset>

        <fieldset className="mt-5">
          <legend className="font-semibold text-white">Eget bilde eller egen tegning</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            <label className="knapp ramme px-5! has-focus-visible:outline-2 outline-white outline-offset-2"><Camera size={18} /> Ta bilde av en skisse
              <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => { aapne(e.target.files?.[0], true); e.target.value = ''; }} />
            </label>
            <label className="knapp ramme px-5! has-focus-visible:outline-2 outline-white outline-offset-2"><Upload size={18} /> Last opp bilde
              <input type="file" accept="image/*" className="sr-only" onChange={(e) => { aapne(e.target.files?.[0], false); e.target.value = ''; }} />
            </label>
          </div>
          {raster && u.symbol !== 'eget' && u.bilde && <button type="button" onClick={() => velgMotiv('eget')} className="mt-2 min-h-11 text-white underline underline-offset-4 cursor-pointer">Bruk bildet mitt igjen</button>}
          {bildefeil && <p role="alert" className="mt-2 text-[#ff8a7d]">{bildefeil}</p>}
          {raster && u.symbol === 'eget' && (
            <div className="mt-4 grid gap-3">
              <label className="block text-white">{raster.skisse ? 'Hvor svake streker som blir med' : 'Hvor mye av bildet som blir med'}
                <input type="range" min="0.05" max="0.95" step="0.01" value={1 - terskel} onChange={(e) => setTerskel(1 - Number(e.target.value))} className="mt-2 block w-full accent-gronn" />
              </label>
              {raster.skisse
                ? <label className="block text-white">Tykkelse på streken<input type="range" min="0" max="6" step="1" value={tykkelse} onChange={(e) => setTykkelse(Number(e.target.value))} className="mt-2 block w-full accent-gronn" /></label>
                : <label className="inline-flex items-center gap-2.5 min-h-11 cursor-pointer"><input type="checkbox" checked={snu} onChange={(e) => setSnu(e.target.checked)} className="size-5 accent-gronn" /> Bytt motiv og bakgrunn</label>}
            </div>
          )}
          <p className="mt-2 text-[15px]">Tegn med tykk, svart tusj på et hvitt ark, og ta bildet rett ovenfra. Bilder blir en silhuett i én farge, så logoer og enkle tegninger fungerer best. Bruk bare det du har rett til å bruke.</p>
        </fieldset>
        {u.symbol && u.linjer.length > 0 && <Valg navn="plass" tittel="Plassering av motivet" valg={Object.entries(PLASSER) as [Utforming['plass'], string][]} verdi={u.plass} sett={(plass) => sett({ plass })} />}

        <Valg navn="form" tittel="Form" valg={Object.entries(FORMER) as [Utforming['form'], string][]} verdi={u.form} sett={(form) => sett({ form })} />
        <label className="mt-3 inline-flex items-center gap-2.5 min-h-11 cursor-pointer"><input type="checkbox" checked={u.kant} onChange={(e) => sett({ kant: e.target.checked })} className="size-5 accent-gronn" /> Kant rundt skiltet</label>
        <Farger navn="bunn" tittel="Farge på platen" v={v} verdi={u.bunn} sett={(bunn) => sett({ bunn })} />
        <Farger navn="farge" tittel="Farge på tekst og motiv" v={v} verdi={u.farge} sett={(farge) => sett({ farge })} />
        {harKunst && <Farger navn="aksent" tittel="Farge på detaljene i motivet" v={v} verdi={u.aksent} sett={(aksent) => sett({ aksent })} />}
        <Valg navn="feste" tittel="Feste" valg={(Object.entries(FESTER) as [Utforming['feste'], string][]).filter(([x]) => (!u.tosidig || utenVeggfeste(x)) && (x !== 'ring' || ringPasser(mal)))} verdi={u.feste} sett={(feste) => { sett({ feste }); if (feste === 'tape') setVisning('bak'); else if (visning === 'bak') setVisning(utenGl ? 'foran' : '3d'); }} />
        <p className="mt-2 text-[15px]">{u.feste === 'ring' ? 'Ett hull på 4 mm. Selve nøkkelringen følger ikke med.' : u.feste === 'uten' ? 'Uten hull og spor, til hylle eller egen montering.' : u.feste === 'skruer' ? 'Forsenkede hull til 4 mm skruer med flatt hode. Skruer følger ikke med.' : 'Spor på baksiden til 19 mm bred, dobbeltsidig monteringstape på minst 1 mm. Tape følger ikke med.'}</p>

        {ok && finnValg(v, valg) && <Prisboks deler={prisdeler(v, { valg, skilt: u })} frakt={portoFor(v, butikk, valg).ore} til={[]} />}
        <div className="mt-6">
          {lagt ? <a href="#kurv" className="knapp fylt">Gå til handlekurven</a> : <button disabled={!!feil} className="knapp fylt disabled:opacity-50 disabled:cursor-default">Legg i handlekurven</button>}
          <p role="status" className="mt-3 min-h-7">{lagt && 'Lagt i handlekurven.'}</p>
        </div>
      </form>
    </div>
  );
}
