// Byggere for stedsnavnskilt og visningsskilt, og for små bilskilt.
import { useDeferredValue, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ChevronDown, Plus, X } from 'lucide-react';
import { pakkeFor, porto, prisdeler, type Bestilt, type Vare } from '../../delt/butikk';
import { BILBUNN, BILFELT, BILFESTER, BILIDEER, bilfarger, bilmaal, lesBilskilt, MAKS_BIL, MATERIALER, ASAFARGER, type Bilbunn, type Bilskilt } from '../../delt/bilskilt';
import { BUNNOM, lesVeiskilt, MAKS_VEILINJER, MAKS_VEITEGN, PILER, SYMBOLGRUPPER, VEGER, VEIBUNN, veibredde, VEIFESTER, VEIIDEER, veimaal, VEISYMBOL, VEITYPER, VEI_MAKS, VEI_MIN, type Pil, type Veibunn, type Veilinje, type Veiskilt, type Veitype } from '../../delt/veiskilt';
import { butikk } from '../innhold';
import { Prisboks } from '../Prisboks';
import { Vis3D } from '../vis3d';
import type { Flate, P, Skilt } from './geometri';
import { somPng } from './png';
import { flereDeler, tegnFlere, type Del2 } from './tegn';
import { ramme, Valg, valgt } from './Valg';
import { lagBilskilt, lagVeiskilt, lastTrafikk, pilform } from './vei';
import data from './veisymboler.json';

type Glyfer = Awaited<ReturnType<typeof lastTrafikk>>;
type Ferdig = { skilt: Skilt; farger: string[] };
const ELLERS: Record<string, string> = { Hvit: '#f4f3ef', Svart: '#1e1f1e', Gul: '#f5b90f', Blå: '#1f5fae', Brun: '#7a3f1d', Grønn: '#0b8a5a', Rød: '#c8281e', Rosa: '#e58aae' };
const hex = (v: Vare, n: string) => v.farger.find((f) => f.navn === n)?.hex ?? ELLERS[n];
const somDel = (v: Vare, r: Ferdig): Del2 => { const [a, b = 'Svart', c = b, d] = r.farger.map((n) => hex(v, n)); return { s: r.skilt, f: [a, b, c, d] }; };
const felt = 'rounded-md border border-[#777b73] bg-[#262924] px-3 min-h-12 text-white';

function lag(v: Vare, valg: string | undefined, skilt: unknown, g: Glyfer): Ferdig | string {
  if (v.bil) { const s = lesBilskilt(skilt), m = bilmaal(valg); return typeof s === 'string' ? s : m ? lagBilskilt(m, s, g) : 'Velg størrelse.'; }
  const s = lesVeiskilt(skilt), mm = veibredde(valg); return typeof s === 'string' ? s : mm ? lagVeiskilt(mm, s, g) : `Velg en bredde fra ${VEI_MIN} til ${VEI_MAKS} cm.`;
}
export function Veibilde({ v, b }: { v: Vare; b: Bestilt }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { lastTrafikk().then((g) => { const l = ref.current, r = lag(v, b.valg, b.skilt, g); if (!l || typeof r === 'string') return; l.width = 480; l.height = 360; tegnFlere(l, [somDel(v, r)]); }).catch(() => {}); }, [v, b]);
  return <canvas ref={ref} role="img" aria-label="Skiltet ditt" className="w-full aspect-[4/3] rounded bg-[#282b26]" />;
}
export async function lagFiler(v: Vare, b: Bestilt) {
  const r = lag(v, b.valg, b.skilt, await lastTrafikk()); if (typeof r === 'string') throw new Error(r); if (r.skilt.feil) throw new Error(r.skilt.feil);
  const { pakk3mf } = await import('./fil3mf'), mat = (b.skilt as Bilskilt).materiale, type = v.bil ? `Bilskilt${mat === 'ASA' ? ' i ASA' : ''}` : VEITYPER[(b.skilt as Veiskilt).type];
  const fil = pakk3mf(type, [{ s: r.skilt, tittel: type, deler: r.farger.map((f, i): [string, number] => [`${i ? 'Farge' : 'Plate'}, ${f}${mat === 'ASA' ? ' ASA' : ''}`, i + 1]) }]); let bin = '';
  for (let i = 0; i < fil.length; i += 8192) bin += String.fromCharCode(...fil.subarray(i, i + 8192));
  const l = document.createElement('canvas'); l.width = 1000; l.height = Math.round(Math.max(380, Math.min(900, (1000 * r.skilt.h) / r.skilt.b + 100))); tegnFlere(l, [somDel(v, r)]);
  return { fil: btoa(bin), bilde: somPng(l) };
}

const d = (q: P[][]) => q.map((p) => `M${p.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`).join('');
function Tegning({ v, r }: { v: Vare; r: Ferdig }) {
  const { b, h, plate, relieff, aksent, tredje = [] } = r.skilt, sti = (f: Flate[]) => d(f.flatMap((x) => [x.ytre, ...x.hull]));
  return <svg viewBox={`${-b / 2} ${-h / 2} ${b} ${h}`} className="max-h-full max-w-full size-full" aria-hidden="true"><path d={d([plate])} fill={hex(v, r.farger[0])} />{[relieff, aksent, tredje].map((f, i) => f.length > 0 && <path key={i} d={sti(f)} fill={hex(v, r.farger[i + 1])} fillRule="evenodd" />)}</svg>;
}
const Pilikon = ({ pil }: { pil: Pil }) => <svg viewBox="-1000 -1000 2000 2000" className="size-6" aria-hidden="true"><path d={d([pilform(pil)])} fill="currentColor" /></svg>;
function Symbolikon({ id }: { id: string }) {
  const s = (data.symboler as unknown as Record<string, { boks: string; lag: [string, number[][]][] }>)[id];
  return <svg viewBox="0 0 1000 1000" className="size-full" aria-hidden="true"><rect width="1000" height="1000" rx="110" fill={ELLERS[s.boks]} />{s.lag.map(([f, p], i) => <path key={i} fill={ELLERS[f]} fillRule="evenodd" d={p.map((k) => `M${k.reduce((r, x, j) => r + (j % 2 ? `${x}L` : `${x} `), '').slice(0, -1)}Z`).join('')} />)}</svg>;
}

type Visning = '3d' | 'foran' | 'bak';
/** Bildet av skiltet til venstre, og skjemaet til høyre */
function Oppsett({ v, r, feil, tekst, valg, skilt, leggI, visBak, children }: { v: Vare; r?: Ferdig; feil: string; tekst: string; valg: string; skilt: Veiskilt | Bilskilt | string; leggI: (b: Bestilt) => void; visBak: boolean; children: ReactNode }) {
  const [visning, setVisning] = useState<Visning>('3d'), [utenGl, setUtenGl] = useState(false), [lagt, setLagt] = useState('');
  const lerret = useRef<HTMLCanvasElement>(null), lerret3d = useRef<HTMLCanvasElement>(null), vis = useRef<Vis3D>(null);
  const nokkel = JSON.stringify([valg, skilt]);
  useEffect(() => {
    try { vis.current = new Vis3D(lerret3d.current!, false); vis.current.styr(); } catch { setUtenGl(true); setVisning('foran'); }
    return () => { vis.current?.slutt(); vis.current = null; };
  }, []);
  useEffect(() => { if (visBak) setVisning('bak'); else setVisning((x) => (x === 'bak' ? (utenGl ? 'foran' : '3d') : x)); }, [visBak]);
  useEffect(() => {
    if (!r) return; const alle = [somDel(v, r)], { b, h } = r.skilt;
    if (visning === '3d') { const l = lerret3d.current!; l.width = 1400; l.height = 980; vis.current?.sett(flereDeler(alle), Math.max(h / 2, b / 2 / 1.42) * 1.22 * (200 / Math.max(b, 120)) ** 0.25); }
    else { const l = lerret.current!; l.width = 1400; l.height = 980; tegnFlere(l, alle, visning === 'bak'); }
  }, [r, visning]);
  const send = (e: FormEvent) => { e.preventDefault(); if (typeof skilt === 'string' || feil || !r) return; leggI({ id: v.id, valg, antall: 1, skilt }); setLagt(nokkel); };
  const deler = typeof skilt === 'string' ? [] : prisdeler(v, { valg, skilt }), sum = deler.reduce((n, [, o]) => n + o, 0);
  return (
    <div className="mt-6 grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-x-16 gap-y-6 items-start">
      <div className="min-w-0 sticky top-16 lg:top-24 z-10 -mx-5 md:mx-0 bg-[#1b1d1a] px-5 md:px-0 py-3 lg:py-0">
        <div className="relative mx-auto w-full h-[30svh] lg:h-auto lg:aspect-[10/7] rounded-md overflow-hidden bg-[linear-gradient(135deg,#d9d6cf,#b5b2aa)]">
          <canvas ref={lerret3d} tabIndex={visning === '3d' ? 0 : -1} role="img" aria-label="Skiltet i 3D. Dra for å snu det, eller bruk piltastene." className={`absolute inset-0 size-full object-contain ${visning === '3d' ? '' : 'invisible'}`} />
          <canvas ref={lerret} role="img" aria-label={`Skiltet sett ${visning === 'bak' ? 'bakfra' : 'forfra'}`} className={`absolute inset-0 size-full object-contain ${visning === '3d' ? 'invisible' : ''}`} />
          {visning === '3d' && <span className="absolute left-3 bottom-2.5 text-[14px] text-[#33362f] pointer-events-none">Dra for å snu skiltet</span>}
        </div>
        <div className="mt-2.5 flex items-center justify-between gap-3 text-[15px]">
          <div role="group" aria-label="Visning" className="flex gap-1.5">{([['3d', '3D'], ['foran', 'Forfra'], ['bak', 'Bakfra']] as const).filter(([x]) => x !== '3d' || !utenGl).map(([x, n]) => <button key={x} type="button" aria-pressed={visning === x} onClick={() => setVisning(x)} className={`rounded-full border px-3.5 min-h-9 cursor-pointer ${visning === x ? valgt : ramme}`}>{n}</button>)}</div>
          <span className="text-right">{tekst}</span>
        </div>
        <p role="status" className={feil ? 'mt-1 text-[#ff8a7d]' : 'sr-only'}>{feil || tekst}</p>
      </div>
      <form onSubmit={send} className="min-w-0">
        <h1 className="text-white text-[34px] md:text-[44px]">{v.tittel}</h1>
        {children}
        {deler.length > 0 && <Prisboks deler={deler} frakt={porto([{ p: pakkeFor(v, valg, undefined, skilt), antall: 1 }], sum, butikk).ore} til={[]} />}
        <div className="mt-6">
          {lagt === nokkel ? <a href="#kurv" className="knapp fylt">Gå til handlekurven</a> : <button disabled={!!feil || !r} className="knapp fylt disabled:opacity-50 disabled:cursor-default">Legg i handlekurven</button>}
          <p role="status" className="mt-3 min-h-7">{lagt === nokkel && 'Lagt i handlekurven.'}</p>
        </div>
      </form>
    </div>
  );
}
/** Mens kunden skriver, står det siste gyldige skiltet */
function useSkilt(v: Vare, valg: string, skilt: unknown) {
  const [g, setG] = useState<Glyfer>(), [feilet, setFeilet] = useState(false), sist = useRef<Ferdig>(undefined);
  useEffect(() => { lastTrafikk().then(setG).catch(() => setFeilet(true)); }, []);
  const n = useDeferredValue(JSON.stringify([valg, skilt])), ny = useMemo(() => { const [a, b] = JSON.parse(n); return g ? lag(v, a, b, g) : undefined; }, [v, n, g]);
  if (ny && typeof ny !== 'string') sist.current = ny;
  return { g, r: sist.current, feil: feilet ? 'Skriften ble ikke lastet. Last siden på nytt.' : typeof ny === 'string' ? ny : ny?.skilt.feil ?? '' };
}

function Linje({ i, l, s, sett, fjern }: { i: number; l: Veilinje; s: Veiskilt; sett: (d: Partial<Veilinje>) => void; fjern?: () => void }) {
  const [apen, setApen] = useState(false), nr = `linje ${i + 1}`;
  return (
    <fieldset className="mt-3 rounded-md border border-[#4a4e46] p-3">
      <legend className="px-1 text-[15px]">Linje {i + 1}</legend>
      {s.type === 'tavle' && (
        <div role="radiogroup" aria-label={`Pil på ${nr}`} className="mb-2.5 flex flex-wrap gap-1.5">
          {i > 0 && <button type="button" role="radio" aria-checked={!l.pil} onClick={() => sett({ pil: undefined })} className={`min-h-11 rounded-md border px-3 text-[15px] cursor-pointer ${!l.pil ? valgt : ramme}`}>Sammen med linjen over</button>}
          {(Object.entries(PILER) as [Pil, string][]).map(([p, n]) => <button key={p} type="button" role="radio" aria-checked={l.pil === p} title={n} aria-label={n} onClick={() => sett({ pil: p })} className={`size-11 grid place-items-center rounded-md border cursor-pointer ${l.pil === p ? valgt : ramme}`}><Pilikon pil={p} /></button>)}
        </div>
      )}
      <div className="flex gap-2">
        <input value={l.t} maxLength={MAKS_VEITEGN} onChange={(e) => sett({ t: e.target.value })} aria-label={`Tekst på ${nr}`} placeholder="Tekst" className={`min-w-0 grow ${felt}`} />
        {s.type !== 'sted' && <input value={l.km ?? ''} maxLength={8} onChange={(e) => sett({ km: e.target.value })} aria-label={`Avstand på ${nr}`} placeholder="Km" className={`w-20 shrink-0 ${felt}`} />}
        {fjern && <button type="button" onClick={fjern} aria-label={`Fjern ${nr}`} className="shrink-0 w-9 grid place-items-center text-white cursor-pointer"><X size={19} /></button>}
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" aria-expanded={apen} onClick={() => setApen(!apen)} className={`inline-flex items-center gap-2 min-h-11 rounded-md border px-3 text-[15px] cursor-pointer ${ramme}`}>{l.sym && <span className="size-7"><Symbolikon id={l.sym} /></span>}{l.sym ? VEISYMBOL[l.sym] : 'Symbol'} <ChevronDown size={16} className={apen ? 'rotate-180' : ''} /></button>
        {s.type !== 'sted' && <select value={l.veg?.k ?? ''} aria-label={`Vegnummer på ${nr}`} onChange={(e) => sett({ veg: e.target.value ? { k: e.target.value as 'e', nr: l.veg?.nr || '6' } : undefined })} className={`${felt} min-h-11! text-[15px]`}><option value="">Uten vegnummer</option>{Object.entries(VEGER).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>}
        {l.veg && <input value={l.veg.nr} inputMode="numeric" maxLength={4} onChange={(e) => sett({ veg: { ...l.veg!, nr: e.target.value } })} aria-label={`Nummeret på vegen, ${nr}`} className={`w-20 min-h-11! ${felt}`} />}
      </div>
      {apen && (
        <div className="mt-2">
          <button type="button" onClick={() => { sett({ sym: undefined }); setApen(false); }} className="min-h-11 text-[15px] text-white underline underline-offset-4 cursor-pointer">Uten symbol</button>
          {Object.entries(SYMBOLGRUPPER).map(([g, m]) => <div key={g} className="mt-1.5"><p className="text-[15px]">{g}</p><div className="mt-1 grid grid-cols-[repeat(auto-fill,minmax(48px,1fr))] gap-1.5">{Object.entries(m).map(([id, n]) => <button key={id} type="button" title={n} aria-label={n} aria-pressed={l.sym === id} onClick={() => { sett({ sym: id }); setApen(false); }} className={`aspect-square rounded-md border p-1 cursor-pointer ${l.sym === id ? 'border-white ring-1 ring-white' : 'border-[#4a4e46] hover:border-white'}`}><Symbolikon id={id} /></button>)}</div></div>)}
        </div>
      )}
    </fieldset>
  );
}
const EGEN = 'Egen bredde';
export default function Veibygger({ v, leggI }: { v: Vare; leggI: (b: Bestilt) => void }) {
  const [str, setStr] = useState((v.valg.find((x) => x.navn === '20 cm') ?? v.valg[0])?.navn ?? '20 cm'), [eget, setEget] = useState('18');
  const [s, setS] = useState<Veiskilt>({ ...VEIIDEER[1].s, feste: 'uten' });
  const valg = str === EGEN ? `${eget.replace('.', ',').replace(/,0?$/, '')} cm` : str, klar = lesVeiskilt(s), { g, r, feil } = useSkilt(v, valg, s);
  const sett = (x: Partial<Veiskilt>) => setS((a) => ({ ...a, ...x })), linje = (i: number, x: Partial<Veilinje>) => setS((a) => ({ ...a, linjer: a.linjer.map((l, j) => (j === i ? { ...l, ...x } : l)) }));
  const ideer = useMemo(() => (g ? VEIIDEER.map((x) => ({ ...x, r: lagVeiskilt(200, { ...x.s, feste: 'uten' }, g) })) : []), [g]);
  const settType = (type: Veitype) => sett({ type, bunn: type === 'sted' ? (s.bunn === 'hvit' ? 'hvit' : 'bla') : s.type === 'sted' ? 'gul' : s.bunn, linjer: s.linjer.map((l, i) => ({ ...l, ...(type === 'tavle' && !i && !l.pil && { pil: 'opp' as const }) })) });
  const bunner = (Object.keys(VEIBUNN) as Veibunn[]).filter((x) => s.type !== 'sted' || x === 'bla' || x === 'hvit');
  return (
    <Oppsett v={v} r={r} feil={feil} valg={valg} skilt={klar} leggI={leggI} visBak={s.feste === 'tape'} tekst={typeof klar !== 'string' && veibredde(valg) ? veimaal(klar, veibredde(valg)!).navn : ''}>
      <fieldset className="mt-6">
        <legend className="font-semibold text-white">Trenger du en idé?</legend>
        <div className="mt-2 grid grid-cols-3 gap-2 min-h-[250px] content-start">{ideer.map((x) => <button key={x.navn} type="button" aria-label={`Bruk ${x.navn}`} onClick={() => sett({ ...x.s, linjer: x.s.linjer.map((l) => ({ ...l })) })} className="grid h-[78px] place-items-center rounded-md border border-[#4a4e46] p-1.5 hover:border-white cursor-pointer"><Tegning v={v} r={x.r} /></button>)}</div>
        <p className="mt-2 text-[15px]">Trykk på en idé, og endre den til din egen.</p>
      </fieldset>
      <Valg navn="type" tittel="Type skilt" valg={Object.entries(VEITYPER) as [Veitype, string][]} verdi={s.type} sett={settType} />
      <Valg navn="bunn" tittel="Bunnfarge" valg={bunner.map((x): [Veibunn, string] => [x, VEIBUNN[x]])} verdi={s.bunn} sett={(bunn) => sett({ bunn })} vis={(x, n) => <span className="flex items-center gap-2.5 text-left"><span className="size-6 shrink-0 rounded-sm border border-black/40" style={{ background: hex(v, n) }} /><span>{n}<span className="block text-[14px] leading-snug opacity-75">{s.type === 'sted' ? (x === 'bla' ? 'Sted og tettsted' : 'Gate og veg') : BUNNOM[x]}</span></span></span>} />
      {s.type === 'vegviser' && <Valg navn="retning" tittel="Spissen peker mot" valg={[['v', 'Venstre'], ['h', 'Høyre']]} verdi={s.retning} sett={(retning) => sett({ retning })} />}
      <div className="mt-7">
        <h2 className="font-semibold text-white text-base tracking-normal">Innhold</h2>
        {s.linjer.map((l, i) => <Linje key={i} i={i} l={l} s={s} sett={(x) => linje(i, x)} fjern={s.linjer.length > 1 ? () => sett({ linjer: s.linjer.filter((_, j) => j !== i).map((q, j) => (!j && s.type === 'tavle' && !q.pil ? { ...q, pil: l.pil ?? 'opp' } : q)) }) : undefined} />)}
        {s.linjer.length < MAKS_VEILINJER && <button type="button" onClick={() => sett({ linjer: [...s.linjer, { t: '', ...(s.type === 'tavle' && { pil: 'hoyre' as const }) }] })} className="mt-2 inline-flex items-center gap-2 min-h-11 text-white underline underline-offset-4 cursor-pointer"><Plus size={18} /> Legg til linje</button>}
      </div>
      <Valg navn="str" tittel="Størrelse (bredde)" valg={[...v.valg.map((x) => [x.navn, x.navn] as [string, string]), [EGEN, EGEN]]} verdi={str} sett={setStr} />
      {str === EGEN && <label className="mt-3 flex items-center gap-2.5"><input value={eget} inputMode="decimal" maxLength={4} onChange={(e) => setEget(e.target.value)} className={`w-24 ${felt}`} /> cm, fra {VEI_MIN} til {VEI_MAKS}</label>}
      <p className="mt-2 text-[15px]">Høyden følger av innholdet, slik som på skiltene langs veien.</p>
      <Valg navn="feste" tittel="Feste" valg={Object.entries(VEIFESTER) as [Veiskilt['feste'], string][]} verdi={s.feste} sett={(feste) => sett({ feste })} />
      <p className="mt-2 text-[15px]">{s.feste === 'skruer' ? 'To forsenkede hull til 4 mm skruer med flatt hode. Skruer følger ikke med.' : s.feste === 'tape' ? 'Spor på baksiden til 19 mm bred, dobbeltsidig monteringstape på minst 1 mm. Tape følger ikke med.' : 'Uten hull og spor, til hylle eller egen montering.'}</p>
    </Oppsett>
  );
}
export function Bilbygger({ v, leggI }: { v: Vare; leggI: (b: Bestilt) => void }) {
  const [valg, setValg] = useState(v.valg[0]?.navn ?? ''), [s, setS] = useState<Bilskilt>({ t: BILIDEER[0], bunn: 'Hvit', felt: 'flagg', kant: true, feste: 'strips', materiale: 'PLA' });
  const klar = lesBilskilt(s), { r, feil } = useSkilt(v, valg, s), m = bilmaal(valg), cm = (n: number) => String(n / 10).replace('.', ',');
  const sett = (x: Partial<Bilskilt>) => setS((a) => ({ ...a, ...x }));
  /** Felt som går sammen med fargen, så kunden slipper feilmeldinger */
  const settBunn = (bunn: Bilbunn) => sett({ bunn, ...(bunn === 'Blå' ? { felt: 'uten' as const } : s.felt === 'flagg' && bilfarger({ ...s, bunn }).length > 4 && { felt: 'n' as const }), ...(s.materiale === 'ASA' && !ASAFARGER.includes(bunn) && { materiale: 'PLA' as const }) });
  return (
    <Oppsett v={v} r={r} feil={feil} valg={valg} skilt={klar} leggI={leggI} visBak={s.feste === 'tape'} tekst={m ? `${cm(m.b)} × ${cm(m.h)} cm` : ''}>
      <label className="mt-6 block font-semibold text-white">Tekst<input value={s.t} maxLength={MAKS_BIL} onChange={(e) => sett({ t: e.target.value.toUpperCase() })} className={`mt-2 block w-full font-normal ${felt}`} /></label>
      <div className="mt-2 flex flex-wrap gap-2">{BILIDEER.map((t) => <button key={t} type="button" onClick={() => sett({ t })} className={`rounded-md border px-3 min-h-10 text-[15px] cursor-pointer ${s.t === t ? valgt : ramme}`}>{t}</button>)}</div>
      <p className="mt-2 text-[15px]">Opptil {MAKS_BIL} tegn, med mellomrom.</p>
      <Valg navn="str" tittel="Størrelse" valg={v.valg.map((x): [string, string] => { const q = bilmaal(x.navn); return [x.navn, q ? `${cm(q.b)} × ${cm(q.h)} cm` : x.navn]; })} verdi={valg} sett={setValg} />
      <Valg navn="bunn" tittel="Farge" valg={Object.entries(BILBUNN) as [Bilbunn, string][]} verdi={s.bunn} sett={settBunn} vis={(x, n) => <span className="flex items-center gap-2.5 text-left"><span className="size-6 shrink-0 rounded-sm border border-black/40" style={{ background: hex(v, x) }} /><span>{x}{n !== x && <span className="block text-[14px] leading-snug opacity-75">{n}</span>}</span></span>} />
      <Valg navn="felt" tittel="Felt til venstre" valg={(Object.entries(BILFELT) as [Bilskilt['felt'], string][]).filter(([x]) => x === 'uten' || (s.bunn !== 'Blå' && bilfarger({ ...s, felt: x }).length <= 4))} verdi={s.felt} sett={(x) => sett({ felt: x })} />
      <label className="mt-3 inline-flex items-center gap-2.5 min-h-11 cursor-pointer"><input type="checkbox" checked={s.kant} onChange={(e) => sett({ kant: e.target.checked })} className="size-5 accent-gronn" /> Strek rundt kanten</label>
      <Valg navn="feste" tittel="Feste" valg={Object.entries(BILFESTER) as [Bilskilt['feste'], string][]} verdi={s.feste} sett={(feste) => sett({ feste })} />
      <p className="mt-2 text-[15px]">{s.feste === 'strips' ? 'Fire hull til strips på opptil 3,6 mm. Strips følger ikke med.' : s.feste === 'skruer' ? 'To forsenkede hull til 4 mm skruer med flatt hode. Skruer følger ikke med.' : 'Spor på baksiden til 19 mm bred, dobbeltsidig monteringstape på minst 1 mm. Tape følger ikke med.'}</p>
      <Valg navn="materiale" tittel="Materiale" valg={(Object.entries(MATERIALER) as [Bilskilt['materiale'], string][])} verdi={s.materiale} sett={(materiale) => sett({ materiale, ...(materiale === 'ASA' && !ASAFARGER.includes(s.bunn) && { bunn: 'Hvit' as const }) })} vis={(x, n) => <span className="text-left">{x}<span className="block text-[14px] leading-snug opacity-75">{n}</span></span>} />
    </Oppsett>
  );
}
