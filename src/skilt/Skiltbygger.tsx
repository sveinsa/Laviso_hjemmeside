import { useDeferredValue, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Upload } from 'lucide-react';
import { kr, type Bestilt, type Vare } from '../../delt/butikk';
import { FESTER, FORMER, lesMaal, lesUtforming, MAKS_LINJER, MAKS_TEGN, PLASSER, SKRIFTER, type Utforming } from '../../delt/skilt';
import { finnOmriss, lesBilde, type Raster } from './bilde';
import { lagSkilt, lastSkrift, type Skilt } from './geometri';
import { tegnSkilt } from './tegn';
import symboler from './symboler.json';

const hex = (v: Vare, navn: string) => v.farger.find((f) => f.navn === navn)?.hex ?? '#888888';
const lerretFor = (l: HTMLCanvasElement, m: { b: number; h: number }, bredde: number) => { l.width = bredde; l.height = Math.round(bredde * Math.min(0.8, Math.max(0.5, (m.h * 1.14) / (m.b * 1.14)))); };

/** Lite bilde av skiltet, til handlekurven */
export function Skiltbilde({ v, b }: { v: Vare; b: Bestilt }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const m = lesMaal(b.valg ?? ''), u = lesUtforming(b.skilt, v.farger);
    if (!m || typeof u === 'string') return;
    lastSkrift(u.skrift).then((s) => { const l = ref.current; if (!l) return; l.width = 360; l.height = 270; tegnSkilt(l, lagSkilt(m.b, m.h, u, s), hex(v, u.bunn), hex(v, u.farge)); });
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
  const l = document.createElement('canvas'); lerretFor(l, m, 900); tegnSkilt(l, s, hex(v, u.bunn), hex(v, u.farge));
  return { fil: btoa(bin), bilde: l.toDataURL('image/png').split(',')[1] };
}

const ramme = 'border-[#777b73] text-white hover:border-white', valgt = 'bg-white text-black border-white';
function Valg<T extends string>({ navn, tittel, valg, verdi, sett, vis }: { navn: string; tittel: string; valg: [T, string][]; verdi: T; sett: (v: T) => void; vis?: (v: T, n: string) => ReactNode }) {
  return (
    <fieldset className="mt-7">
      <legend className="font-semibold text-white">{tittel}</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {valg.map(([id, n]) => (
          <label key={id} className={`rounded-md border px-4 py-2 cursor-pointer has-focus-visible:outline-2 outline-offset-2 outline-white ${id === verdi ? valgt : ramme}`}>
            <input type="radio" name={navn} className="sr-only" checked={id === verdi} onChange={() => sett(id)} />{vis ? vis(id, n) : n}
          </label>
        ))}
      </div>
    </fieldset>
  );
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

export default function Skiltbygger({ v, leggI }: { v: Vare; leggI: (b: Bestilt) => void }) {
  const [valg, setValg] = useState((v.valg[1] ?? v.valg[0])?.navn ?? '');
  const [u, setU] = useState<Utforming>({
    form: 'rektangel', skrift: 'moderne', bunn: v.farger[0]?.navn ?? '', farge: v.farger[1]?.navn ?? '', kant: true, feste: 'skruer', symbol: 'hytte', plass: 'venstre',
    linjer: [{ t: 'Familien', s: 'liten' }, { t: 'Nordmann', s: 'vanlig' }, { t: '', s: 'liten' }],
  });
  const [raster, setRaster] = useState<Raster>();
  const [terskel, setTerskel] = useState(0.5);
  const [snu, setSnu] = useState(false);
  const [bildefeil, setBildefeil] = useState('');
  const [bakside, setBakside] = useState(false);
  const [skilt, setSkilt] = useState<Skilt>();
  const [feil, setFeil] = useState('');
  const [lagt, setLagt] = useState(false);
  const lerret = useRef<HTMLCanvasElement>(null);
  const mal = lesMaal(valg), pris = v.valg.find((x) => x.navn === valg)?.ore ?? 0;
  const sett = (d: Partial<Utforming>) => { setU((x) => ({ ...x, ...d })); setLagt(false); };
  const sen = useDeferredValue(u);

  useEffect(() => {
    if (!raster) return;
    try { const bilde = finnOmriss(raster, terskel, snu); setBildefeil(''); setU((x) => ({ ...x, symbol: 'eget', bilde })); } catch (e) { setBildefeil((e as Error).message); }
    setLagt(false);
  }, [raster, terskel, snu]);

  useEffect(() => {
    let av = false;
    const klar = lesUtforming(sen, v.farger);
    if (typeof klar === 'string' || !mal) { setFeil(typeof klar === 'string' ? klar : 'Velg størrelse.'); return; }
    lastSkrift(klar.skrift).then((s) => { if (av) return; const ny = lagSkilt(mal.b, mal.h, klar, s); setSkilt(ny); setFeil(ny.feil); }).catch(() => !av && setFeil('Skriften kunne ikke lastes. Last siden på nytt.'));
    return () => { av = true; };
  }, [sen, valg]);

  useEffect(() => {
    if (!skilt || !lerret.current) return;
    lerretFor(lerret.current, skilt, 1400);
    tegnSkilt(lerret.current, skilt, hex(v, u.bunn), hex(v, u.farge), bakside);
  }, [skilt, bakside, u.bunn, u.farge]);

  const aapne = async (fil?: File) => {
    if (!fil) return;
    setBildefeil('');
    try { const r = await lesBilde(fil); setTerskel(r.terskel); setSnu(false); setRaster(r); } catch (e) { setBildefeil((e as Error).message); }
  };
  const send = (e: FormEvent) => {
    e.preventDefault();
    const klar = lesUtforming(u, v.farger);
    if (typeof klar === 'string') return setFeil(klar);
    if (feil) return;
    leggI({ id: v.id, valg, antall: 1, skilt: klar }); setLagt(true);
  };
  const linje = (i: number, d: Partial<Utforming['linjer'][number]>) => sett({ linjer: u.linjer.map((l, j) => (j === i ? { ...l, ...d } : l)) });

  return (
    <div className="mt-6 grid lg:grid-cols-[1.35fr_1fr] gap-x-16 gap-y-6 items-start">
      <div className="sticky top-16 lg:top-24 z-10 -mx-5 md:mx-0 bg-[#1b1d1a] px-5 md:px-0 py-3 lg:py-0">
        <canvas ref={lerret} role="img" aria-label={`Forhåndsvisning av skiltet, ${bakside ? 'baksiden' : 'forsiden'}`} className="block mx-auto w-full max-h-[34svh] lg:max-h-none object-contain rounded-md bg-[#282b26]" />
        <div className="mt-2.5 flex items-center justify-between gap-4 text-[15px]">
          <span>{valg}, {skilt ? '4 mm tykt' : 'laster …'}</span>
          <button type="button" onClick={() => setBakside(!bakside)} className="min-h-9 text-white underline underline-offset-4 cursor-pointer">{bakside ? 'Vis forsiden' : 'Vis baksiden'}</button>
        </div>
        <p role="status" className={feil ? 'mt-1 text-[#ff8a7d]' : 'sr-only'}>{feil || 'Skiltet kan printes.'}</p>
      </div>

      <form onSubmit={send}>
        <h1 className="text-white text-[34px] md:text-[44px]">{v.tittel}</h1>
        <p className="mt-3 text-2xl text-white">{kr(pris)}</p>

        <Valg navn="str" tittel="Størrelse" valg={v.valg.map((x) => [x.navn, x.navn])} verdi={valg} sett={(x) => { setValg(x); setLagt(false); }} />

        <fieldset className="mt-7">
          <legend className="font-semibold text-white">Tekst</legend>
          {u.linjer.slice(0, MAKS_LINJER).map((l, i) => (
            <div key={i} className="mt-2 flex gap-2">
              <input value={l.t} maxLength={MAKS_TEGN} onChange={(e) => linje(i, { t: e.target.value })} aria-label={`Linje ${i + 1}`} placeholder={`Linje ${i + 1}`} className="min-w-0 grow rounded-md border border-[#777b73] bg-[#262924] px-4 min-h-12 text-white" />
              <select value={l.s} onChange={(e) => linje(i, { s: e.target.value as 'vanlig' })} aria-label={`Størrelse på linje ${i + 1}`} className="rounded-md border border-[#777b73] bg-[#262924] px-3 min-h-12 text-white cursor-pointer">
                <option value="liten">Liten</option><option value="vanlig">Vanlig</option><option value="stor">Stor</option>
              </select>
            </div>
          ))}
        </fieldset>
        <Valg navn="skrift" tittel="Skrift" valg={Object.entries(SKRIFTER) as [Utforming['skrift'], string][]} verdi={u.skrift} sett={(skrift) => sett({ skrift })} />

        <fieldset className="mt-7">
          <legend className="font-semibold text-white">Symbol eller eget bilde</legend>
          <div className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(48px,1fr))] gap-1.5 max-h-[216px] overflow-y-auto pr-1 py-1">
            <button type="button" aria-pressed={!u.symbol} onClick={() => sett({ symbol: '' })} className={`h-12 rounded-md border text-[15px] cursor-pointer ${!u.symbol ? valgt : ramme}`}>Uten</button>
            {Object.entries(symboler).map(([id, s]) => (
              <button key={id} type="button" title={s.navn} aria-label={s.navn} aria-pressed={u.symbol === id} onClick={() => sett({ symbol: id })} className={`h-12 grid place-items-center rounded-md border cursor-pointer ${u.symbol === id ? valgt : ramme}`}><Symbol id={id} /></button>
            ))}
          </div>
          <label className="mt-3 knapp ramme has-focus-visible:outline-2 outline-white outline-offset-2"><Upload size={18} /> Last opp eget bilde
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => { aapne(e.target.files?.[0]); e.target.value = ''; }} />
          </label>
          {raster && u.symbol !== 'eget' && u.bilde && <button type="button" onClick={() => sett({ symbol: 'eget' })} className="ml-4 text-white underline underline-offset-4 cursor-pointer">Bruk bildet igjen</button>}
          {bildefeil && <p className="mt-2 text-[#ff8a7d]">{bildefeil}</p>}
          {raster && u.symbol === 'eget' && (
            <div className="mt-4">
              <label className="block text-white">Hvor mye av bildet som blir med
                <input type="range" min="0.05" max="0.95" step="0.01" value={1 - terskel} onChange={(e) => setTerskel(1 - Number(e.target.value))} className="mt-2 block w-full accent-gronn" />
              </label>
              <label className="mt-2 inline-flex items-center gap-2.5 min-h-11 cursor-pointer"><input type="checkbox" checked={snu} onChange={(e) => setSnu(e.target.checked)} className="size-5 accent-gronn" /> Bytt motiv og bakgrunn</label>
            </div>
          )}
          <p className="mt-2 text-[15px]">Bildet blir en silhuett i én farge. Logoer og enkle tegninger fungerer best. Bruk bare bilder du har rett til å bruke.</p>
        </fieldset>
        {u.symbol && <Valg navn="plass" tittel="Plassering" valg={Object.entries(PLASSER) as [Utforming['plass'], string][]} verdi={u.plass} sett={(plass) => sett({ plass })} />}

        <Valg navn="form" tittel="Form" valg={Object.entries(FORMER) as [Utforming['form'], string][]} verdi={u.form} sett={(form) => sett({ form })} />
        <label className="mt-3 inline-flex items-center gap-2.5 min-h-11 cursor-pointer"><input type="checkbox" checked={u.kant} onChange={(e) => sett({ kant: e.target.checked })} className="size-5 accent-gronn" /> Opphøyd kant rundt skiltet</label>
        <Farger navn="bunn" tittel="Farge på platen" v={v} verdi={u.bunn} sett={(bunn) => sett({ bunn })} />
        <Farger navn="farge" tittel="Farge på tekst og symbol" v={v} verdi={u.farge} sett={(farge) => sett({ farge })} />
        <Valg navn="feste" tittel="Feste" valg={Object.entries(FESTER) as [Utforming['feste'], string][]} verdi={u.feste} sett={(feste) => { sett({ feste }); setBakside(feste === 'tape'); }} />
        <p className="mt-2 text-[15px]">{u.feste === 'skruer' ? 'Forsenkede hull til 4 mm skruer med flatt hode.' : 'Spor på baksiden til 19 mm bred, dobbeltsidig monteringstape på minst 1 mm.'} Festemateriell følger ikke med.</p>

        <div className="mt-8">
          {lagt ? <a href="#kurv" className="knapp fylt">Gå til handlekurven</a> : <button disabled={!!feil} className="knapp fylt disabled:opacity-50 disabled:cursor-default">Legg i handlekurven</button>}
          <p role="status" className="mt-3 min-h-7">{lagt && 'Lagt i handlekurven.'}</p>
        </div>
      </form>
    </div>
  );
}
