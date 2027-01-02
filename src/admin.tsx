// Administratorsiden på laviso.no/admin. Skjemaene bygges av .pages.yml, så alt som kan endres i Pages CMS, kan endres her.
import './index.css';
import '@fontsource-variable/hanken-grotesk';
import { ArrowDown, ArrowLeft, ArrowUp, Bold, ImagePlus, Images, Link2, List, Plus, Trash2 } from 'lucide-react';
import { marked } from 'marked';
import { createContext, useContext, useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { Bruksanvisning } from './Bruksanvisning';
import skjemaData from './skjema.json';

interface Felt { name: string; label?: string; type: string; required?: boolean; description?: string; default?: unknown; list?: unknown; fields?: Felt[]; options?: { multiple?: boolean; values?: string[] } }
interface Skjema { name: string; label: string; type: 'collection' | 'file'; path: string; fields: Felt[] }
interface Fil { sti: string; sha: string | null; data: Record<string, any>; tekst: string }
const SKJEMA = skjemaData as unknown as Skjema[];
/** Feltene som brukes mest. Resten ligger under «Flere innstillinger». */
const VIKTIGE: Record<string, string[]> = { produkter: ['tittel', 'pris', 'kort', 'bilder', 'body', 'valg_navn', 'valg', 'farge_navn', 'farger', 'kategorier', 'lager', 'apner', 'utsolgt', 'skjult', 'pa_forsiden'] };
const fra = (f: Fil) => SKJEMA.find((s) => (s.type === 'file' ? f.sti === s.path : f.sti.startsWith(`${s.path}/`)))!;
const bildeadresse = (b: string) => `../${b.replace(/^\//, '').split('/').map(encodeURIComponent).join('/')}`;
const slug = (t: string) => t.toLowerCase().replace(/æ/g, 'ae').replace(/ø/g, 'o').replace(/å/g, 'a').normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);

let nokkel = '';
try { nokkel = sessionStorage.getItem('nokkel') || localStorage.getItem('nokkel') || ''; } catch { /* lagring er slått av */ }
const glem = () => { nokkel = ''; try { sessionStorage.removeItem('nokkel'); localStorage.removeItem('nokkel'); } catch { /* lagring er slått av */ } };
async function api(sti: string, kropp?: unknown) {
  const s = await fetch(`../api/admin/rediger/${sti}`, { method: kropp ? 'POST' : 'GET', headers: { Authorization: `Bearer ${nokkel}`, 'Content-Type': 'application/json' }, body: kropp ? JSON.stringify(kropp) : undefined }).catch(() => null);
  const d = await s?.json().catch(() => null);
  if (!s?.ok || !d) throw Object.assign(Error(d?.feil || 'Får ikke kontakt. Sjekk nettet og prøv igjen.'), { status: s?.status });
  return d;
}

/** Bilder som er valgt, men ikke lagret ennå: adressen i innholdet og selve bildet */
type Nye = Map<string, string>;
const Bilder = createContext<{ nye: Nye; leggTil: (f: File) => Promise<string>; bibliotek: () => Promise<string[]> }>(null!);
/** Krymper bildet i nettleseren. Da følger heller ikke stedsinformasjon fra mobilen med. */
async function krymp(f: File): Promise<string> {
  const b = await createImageBitmap(f, { imageOrientation: 'from-image' }).catch(() => { throw Error('Bildet kan ikke leses. Bruk JPG, PNG eller WebP.'); });
  const k = Math.min(1, 2000 / Math.max(b.width, b.height)), c = document.createElement('canvas');
  c.width = Math.round(b.width * k); c.height = Math.round(b.height * k);
  const x = c.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.86);
}

const rute = 'w-full rounded-lg border border-[#8d8a80] bg-white px-3.5 text-blekk';
const kn = 'inline-flex items-center justify-center gap-2 min-h-11 rounded-lg border border-blekk bg-white px-4 font-semibold text-blekk cursor-pointer disabled:opacity-50';
const sort = 'inline-flex items-center justify-center gap-2 min-h-12 rounded-lg bg-blekk px-5 font-semibold text-white';
const ikon = 'inline-flex items-center justify-center size-11 shrink-0 rounded-lg border border-[#b9b5a9] bg-white text-blekk cursor-pointer disabled:opacity-30';
const Mini = ({ b, k = 'size-20' }: { b?: string; k?: string }) => { const { nye } = useContext(Bilder); const [feil, setFeil] = useState(false); useEffect(() => setFeil(false), [b]); return b && !feil ? <img src={nye.get(b) ?? bildeadresse(b)} alt="" loading="lazy" onError={() => setFeil(true)} className={`${k} rounded-md object-cover bg-[#ddd9ce]`} /> : <span className={`${k} inline-flex items-center justify-center rounded-md bg-[#ddd9ce] p-1 text-center text-xs`}>{b ? 'Kommer snart' : 'Uten bilde'}</span>; };

function Velger({ navn, flere, valgt }: { navn: string; flere?: boolean; valgt: (b: string[]) => void }) {
  const { leggTil, bibliotek } = useContext(Bilder), fil = useRef<HTMLInputElement>(null);
  const [liste, setListe] = useState<string[] | null>(null), [sok, setSok] = useState(''), [feil, setFeil] = useState(''), [vent, setVent] = useState(false);
  const last = async (fs: File[]) => { setFeil(''); setVent(true); try { const ut: string[] = []; for (const f of fs) ut.push(await leggTil(f)); valgt(ut); } catch (e) { setFeil((e as Error).message); } setVent(false); };
  const vist = liste?.filter((b) => b.toLowerCase().includes(sok.toLowerCase())).slice(0, 60);
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={vent} onClick={() => fil.current!.click()} className={kn}><ImagePlus size={18} />{vent ? 'Gjør klart …' : navn}</button>
        <button type="button" onClick={async () => { if (liste) return setListe(null); try { setListe(await bibliotek()); } catch (e) { setFeil((e as Error).message); } }} aria-expanded={!!liste} className={kn}><Images size={18} />Bruk et fra siden</button>
      </div>
      <input ref={fil} type="file" accept="image/*" multiple={flere} hidden onChange={(e) => { const fs = [...(e.target.files ?? [])]; e.target.value = ''; if (fs.length) last(fs); }} />
      {feil && <p role="alert" className="mt-2 text-[#a3271b]">{feil}</p>}
      {vist && (
        <div className="mt-3 rounded-lg border border-[#b9b5a9] bg-white p-3">
          <input type="search" value={sok} onChange={(e) => setSok(e.target.value)} placeholder="Søk i filnavn" aria-label="Søk i bildene" className={`${rute} min-h-11`} />
          <div className="mt-3 grid max-h-80 grid-cols-3 gap-2 overflow-auto sm:grid-cols-5">
            {vist.map((b) => <button key={b} type="button" title={b} aria-label={b} onClick={() => { valgt([b]); setListe(null); }} className="cursor-pointer"><Mini b={b} k="w-full aspect-square" /></button>)}
          </div>
        </div>
      )}
    </div>
  );
}

const Flytt = ({ i, n, flytt, fjern }: { i: number; n: number; flytt: (til: number) => void; fjern: () => void }) => (
  <span className="flex gap-1.5">
    <button type="button" aria-label="Flytt opp" disabled={!i} onClick={() => flytt(i - 1)} className={ikon}><ArrowUp size={18} /></button>
    <button type="button" aria-label="Flytt ned" disabled={i === n - 1} onClick={() => flytt(i + 1)} className={ikon}><ArrowDown size={18} /></button>
    <button type="button" aria-label="Fjern" onClick={fjern} className={ikon}><Trash2 size={18} /></button>
  </span>
);
const flyttet = <T,>(l: T[], a: number, b: number) => { const u = [...l]; u.splice(b, 0, ...u.splice(a, 1)); return u; };

function Tekstfelt({ id, v, sett }: { id: string; v: string; sett: (v: string) => void }) {
  const r = useRef<HTMLTextAreaElement>(null);
  const [vis, setVis] = useState(false);
  useEffect(() => { const t = r.current; if (t) { t.style.height = 'auto'; t.style.height = `${Math.min(t.scrollHeight + 4, 560)}px`; } }, [v, vis]);
  const rundt = (lag: (valgt: string) => [string, number, number]) => { const t = r.current!, a = t.selectionStart, b = t.selectionEnd, [ny, fraP, tilP] = lag(v.slice(a, b)); sett(v.slice(0, a) + ny + v.slice(b)); requestAnimationFrame(() => { t.focus(); t.setSelectionRange(a + fraP, a + tilP); }); };
  return (
    <div>
      <div className="mb-2 flex flex-wrap gap-1.5">
        <button type="button" aria-label="Fet skrift" title="Fet skrift" onClick={() => rundt((x) => [`**${x || 'fet tekst'}**`, 2, 2 + (x || 'fet tekst').length])} className={ikon}><Bold size={18} /></button>
        <button type="button" aria-label="Punktliste" title="Punktliste" onClick={() => rundt((x) => { const for_ = v.slice(0, r.current!.selectionStart), luft = !for_ || for_.endsWith('\n\n') ? '' : for_.endsWith('\n') ? '\n' : '\n\n', l = luft + (x || 'punkt').split('\n').map((y) => `- ${y}`).join('\n'); return [l, luft.length + 2, l.length]; })} className={ikon}><List size={18} /></button>
        <button type="button" aria-label="Lenke" title="Lenke" onClick={() => rundt((x) => { const t = x || 'tekst'; return [`[${t}](https://)`, t.length + 3, t.length + 11]; })} className={ikon}><Link2 size={18} /></button>
        <button type="button" aria-pressed={vis} onClick={() => setVis(!vis)} className={kn}>{vis ? 'Skriv videre' : 'Se hvordan det blir'}</button>
      </div>
      {vis ? <div className="lys brodtekst rounded-lg bg-white p-4" dangerouslySetInnerHTML={{ __html: marked.parse(v, { async: false, breaks: true }) }} /> : <textarea ref={r} id={id} value={v} onChange={(e) => sett(e.target.value)} rows={5} className={`${rute} py-2.5 leading-relaxed`} />}
    </div>
  );
}

function Tall({ id, v, sett }: { id: string; v: unknown; sett: (v: unknown) => void }) {
  const [t, setT] = useState(v == null ? '' : String(v).replace('.', ',')), tall = Number(t.replace(/\s/g, '').replace(',', '.')), feil = t.trim() !== '' && !Number.isFinite(tall);
  return <><input id={id} inputMode="decimal" value={t} aria-invalid={feil} onChange={(e) => { const x = e.target.value, n = Number(x.replace(/\s/g, '').replace(',', '.')); setT(x); sett(x.trim() === '' ? null : Number.isFinite(n) ? n : x); }} className={`${rute} min-h-11 max-w-44`} />{feil && <p role="alert" className="mt-1 text-[#a3271b]">Skriv et tall.</p>}</>;
}

function Felter({ felter, data, sett }: { felter: Felt[]; data: Record<string, any>; sett: (d: Record<string, any>) => void }) {
  return <div className="grid gap-6">{felter.map((f) => <Ett key={f.name} f={f} v={data[f.name]} sett={(v) => { const d = { ...data }; if (v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length)) { if (f.name in d) { if (v === null || v === undefined) delete d[f.name]; else d[f.name] = v; } } else d[f.name] = v; sett(d); }} />)}</div>;
}

function Ett({ f, v, sett }: { f: Felt; v: any; sett: (v: any) => void }) {
  const id = useId(), navn = f.label ?? f.name;
  const ramme = (b: ReactNode, gruppe?: boolean) => (
    <div role={gruppe ? 'group' : undefined} aria-labelledby={gruppe ? `${id}n` : undefined}>
      {gruppe ? <p id={`${id}n`} className="font-semibold text-blekk">{navn}</p> : <label htmlFor={id} className="font-semibold text-blekk">{navn}{f.required && ' *'}</label>}
      {f.description && <p className="text-[15px] leading-snug">{f.description}</p>}
      <div className="mt-2">{b}</div>
    </div>
  );
  if (f.type === 'boolean') return <div><label className="flex min-h-11 cursor-pointer items-center gap-3 font-semibold text-blekk"><input type="checkbox" checked={!!v} onChange={(e) => sett(e.target.checked)} className="size-6 accent-[#1b1d1a]" />{navn}</label>{f.description && <p className="text-[15px] leading-snug">{f.description}</p>}</div>;
  if (f.type === 'image') {
    const flere = !!f.options?.multiple || !!f.list, l: string[] = (Array.isArray(v) ? v : [v]).filter(Boolean);
    return ramme(<>
      {l.length > 0 && <ul className="mb-3 grid gap-2">{l.map((b, i) => <li key={b + i} className="flex items-center gap-3"><Mini b={b} />{flere ? <Flytt i={i} n={l.length} flytt={(t) => sett(flyttet(l, i, t))} fjern={() => sett(l.filter((_, k) => k !== i))} /> : <button type="button" onClick={() => sett(null)} className={kn}><Trash2 size={18} />Fjern</button>}</li>)}</ul>}
      <Velger navn={l.length && !flere ? 'Bytt bilde' : 'Legg til bilde'} flere={flere} valgt={(b) => sett(flere ? [...l, ...b] : b[0])} />
    </>, true);
  }
  if (f.type === 'select') {
    const l: string[] = Array.isArray(v) ? v : v ? [v] : [], flere = !!f.options?.multiple;
    return ramme(<div className="flex flex-wrap gap-2">{f.options?.values?.map((x) => { const pa = l.includes(x); return <label key={x} className={`inline-flex min-h-11 cursor-pointer items-center rounded-lg border px-4 has-focus-visible:outline-2 ${pa ? 'border-blekk bg-blekk text-white' : 'border-[#8d8a80] bg-white text-blekk'}`}><input type={flere ? 'checkbox' : 'radio'} name={id} checked={pa} className="sr-only" onChange={() => sett(flere ? (pa ? l.filter((y) => y !== x) : [...l, x]) : x)} />{x}</label>; })}</div>, true);
  }
  if (f.type === 'object' && f.fields) {
    const l: Record<string, any>[] = Array.isArray(v) ? v : [], forst = f.fields[0].name, medBilde = f.fields.find((x) => x.type === 'image')?.name;
    return ramme(<>
      <ul className="grid gap-2">{l.map((o, i) => (
        <li key={i} className="rounded-lg border border-[#b9b5a9] bg-[#f7f5f0]">
          <details open={!Object.keys(o).length || undefined}>
            <summary className="flex min-h-12 cursor-pointer items-center gap-3 px-3.5 py-2 text-blekk">{medBilde && o[medBilde] && <Mini b={o[medBilde]} k="size-10" />}<span className="min-w-0 break-words">{String(o[forst] ?? '') || 'Ny'}{o.pris ? `, ${o.pris} kr` : ''}</span></summary>
            <div className="border-t border-[#d6d2c6] p-3.5"><Felter felter={f.fields!} data={o} sett={(d) => sett(l.map((x, k) => (k === i ? d : x)))} /><div className="mt-5"><Flytt i={i} n={l.length} flytt={(t) => sett(flyttet(l, i, t))} fjern={() => sett(l.filter((_, k) => k !== i))} /></div></div>
          </details>
        </li>))}
      </ul>
      <button type="button" onClick={() => sett([...l, {}])} className={`${kn} mt-2`}><Plus size={18} />Legg til</button>
    </>, true);
  }
  if (f.list) {
    const l: any[] = Array.isArray(v) ? v : [];
    return ramme(<>
      <ul className="grid gap-2">{l.map((x, i) => <li key={`${i}-${l.length}`} className="flex flex-wrap gap-2"><div className="min-w-40 flex-1">{f.type === 'number' ? <Tall id={`${id}-${i}`} v={x} sett={(t) => sett(l.map((y, k) => (k === i ? t : y)))} /> : <input aria-label={`${navn} ${i + 1}`} value={x ?? ''} onChange={(e) => sett(l.map((y, k) => (k === i ? e.target.value : y)))} className={`${rute} min-h-11`} />}</div><Flytt i={i} n={l.length} flytt={(t) => sett(flyttet(l, i, t))} fjern={() => sett(l.filter((_, k) => k !== i))} /></li>)}</ul>
      <button type="button" onClick={() => sett([...l, f.type === 'number' ? 0 : ''])} className={`${kn} mt-2`}><Plus size={18} />Legg til</button>
    </>, true);
  }
  if (f.type === 'rich-text') return ramme(<Tekstfelt id={id} v={v ?? ''} sett={sett} />);
  if (f.type === 'text') return ramme(<textarea id={id} value={v ?? ''} rows={Math.min(10, Math.max(3, String(v ?? '').length / 60))} onChange={(e) => sett(e.target.value)} className={`${rute} py-2.5`} />);
  if (f.type === 'number') return ramme(<Tall id={id} v={v} sett={sett} />);
  return ramme(<input id={id} type={f.type === 'date' ? 'date' : 'text'} value={v == null ? '' : f.type === 'date' ? String(v).slice(0, 10) : v} onChange={(e) => sett(e.target.value || (f.type === 'date' ? null : ''))} className={`${rute} min-h-11 ${f.type === 'date' ? 'max-w-52' : ''}`} />);
}

/** Finner det som mangler eller er feil før lagring */
function mangler(felter: Felt[], d: Record<string, any>): string {
  for (const f of felter) {
    const v = d[f.name], navn = f.label ?? f.name;
    if (f.required && (v == null || v === '')) return `Fyll ut «${navn}».`;
    if (f.type === 'number' && (Array.isArray(v) ? v : [v]).some((x) => x != null && typeof x !== 'number')) return `«${navn}» må være et tall.`;
    if (f.fields && Array.isArray(v)) for (const o of v) { const m = mangler(f.fields, o); if (m) return `${navn}: ${m}`; }
  }
  return '';
}

function Redigering({ fil, lagret, tilbake, urort }: { fil: Fil; lagret: (f: Fil | null, svar: { commit: string }) => void; tilbake: () => void; urort: (rort: boolean) => void }) {
  const s = fra(fil), liste = s.type === 'collection';
  const [data, setData] = useState(fil.data), [tekst, setTekst] = useState(fil.tekst), [feil, setFeil] = useState(''), [vent, setVent] = useState(false);
  const { nye } = useContext(Bilder);
  const endret = JSON.stringify(data) !== JSON.stringify(fil.data) || tekst !== fil.tekst;
  useEffect(() => { urort(endret); return () => urort(false); }, [endret]);
  const lagre = async (slett?: boolean) => {
    const m = slett ? '' : mangler(s.fields, data); setFeil(m); if (m) return;
    let sti = fil.sti;
    if (!fil.sha) { const n = slug(String(data.tittel ?? '')); if (!n) return setFeil('Navnet må ha minst én bokstav eller et tall.'); sti = `${s.path}/${s.name === 'aktuelt' ? `${String(data.dato).slice(0, 10)}-` : ''}${n}.md`; }
    setVent(true);
    const brukt = JSON.stringify(data), bilder = slett ? [] : [...nye].filter(([b]) => brukt.includes(JSON.stringify(b))).map(([b, d]) => ({ sti: `public/${b}`, data: d.split(',')[1] }));
    try { const svar = await api('lagre', { sti, sha: fil.sha, data, tekst, bilder, ...(slett && { slett }) }); lagret(slett ? null : { sti, sha: svar.sha, data, tekst }, svar); } catch (e) { setFeil((e as Error).message); setVent(false); }
  };
  const viktig = VIKTIGE[s.name], forst = viktig ? viktig.map((n) => s.fields.find((f) => f.name === n)).filter((f): f is Felt => !!f) : s.fields, resten = viktig ? s.fields.filter((f) => !viktig.includes(f.name)) : [];
  const alle = { ...data, body: tekst }, sett = (d: Record<string, any>) => { const { body, ...r } = d; setTekst(body ?? ''); setData(r); };
  return (
    <form onSubmit={(e) => { e.preventDefault(); lagre(); }} className="pb-32">
      <button type="button" onClick={tilbake} className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-blekk"><ArrowLeft size={18} />{liste ? s.label : 'Alt innhold'}</button>
      <h1 className="mt-2 mb-7 text-3xl text-blekk">{liste ? data.tittel || (s.name === 'aktuelt' ? 'Ny nyhet' : 'Ny vare') : s.label}</h1>
      <Felter felter={forst} data={alle} sett={sett} />
      {resten.length > 0 && <details className="mt-8 rounded-lg border border-[#b9b5a9] p-4"><summary className="cursor-pointer font-semibold text-blekk">Flere innstillinger</summary><div className="mt-5"><Felter felter={resten} data={alle} sett={sett} /></div></details>}
      {liste && fil.sha && <button type="button" disabled={vent} onClick={() => confirm(`Slette «${data.tittel}» fra nettsiden?`) && lagre(true)} className={`${kn} mt-10 !border-[#a3271b] !text-[#a3271b]`}><Trash2 size={18} />Slett</button>}
      <div className="fixed inset-x-0 bottom-0 border-t border-[#cfcabd] bg-papir px-5 py-3">
        <div className="mx-auto flex max-w-[720px] flex-wrap items-center gap-x-4 gap-y-2">
          <button disabled={vent || (!endret && !!fil.sha)} className="inline-flex min-h-12 cursor-pointer items-center rounded-lg bg-blekk px-7 font-semibold text-white disabled:opacity-45">{vent ? 'Lagrer …' : 'Lagre og publiser'}</button>
          <p role="alert" className="min-w-0 flex-1 text-[#a3271b]">{feil}</p>
        </div>
      </div>
    </form>
  );
}

function Innlogging({ inn }: { inn: () => Promise<void> }) {
  const [feil, setFeil] = useState(''), [vent, setVent] = useState(false);
  const send = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); const f = new FormData(e.currentTarget); setVent(true); setFeil(''); nokkel = String(f.get('nokkel')).trim();
    try { await inn(); try { (f.get('husk') ? localStorage : sessionStorage).setItem('nokkel', nokkel); } catch { /* lagring er slått av */ } } catch (x) { nokkel = ''; setFeil((x as Error).message); setVent(false); }
  };
  return (
    <form onSubmit={send} className="grid max-w-md gap-5">
      <h1 className="text-3xl text-blekk">Administrator</h1>
      <p>Logg inn med samme nøkkel som på ordrelisten.</p>
      <input name="bruker" autoComplete="username" defaultValue="laviso" hidden readOnly />
      <label className="font-semibold text-blekk">Nøkkel<input name="nokkel" type="password" required autoComplete="current-password" className={`${rute} mt-2 min-h-12 font-normal`} /></label>
      <label className="flex min-h-11 cursor-pointer items-center gap-3"><input type="checkbox" name="husk" className="size-6 accent-[#1b1d1a]" />Hold meg innlogget på denne enheten</label>
      <button disabled={vent} className="min-h-12 cursor-pointer rounded-lg bg-blekk font-semibold text-white disabled:opacity-50">{vent ? 'Åpner …' : 'Logg inn'}</button>
      <p role="alert" className="text-[#a3271b]">{feil}</p>
    </form>
  );
}

const Oppsett = () => (
  <section className="rounded-xl bg-white p-5 brodtekst lys">
    <h2 className="text-2xl text-blekk">Ett steg gjenstår</h2>
    <p>For at endringer skal kunne lagres herfra, trenger nettsiden en nøkkel fra GitHub. Det gjør du én gang.</p>
    <ol>
      <li>Åpne <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer">ny nøkkel i GitHub</a>. Kall den «laviso admin», og velg hvor lenge den skal vare.</li>
      <li>Under «Repository access» velger du «Only select repositories» og Laviso_hjemmeside.</li>
      <li>Under «Permissions» legger du til «Contents» og velger «Read and write». Ingen andre tilganger trengs.</li>
      <li>Trykk «Generate token» og kopier den.</li>
      <li>I Cloudflare åpner du «laviso», så «Settings» og «Variables and Secrets». Legg til en «Secret» med navnet GITHUB_NOKKEL, lim inn nøkkelen og trykk «Deploy».</li>
      <li>Last denne siden på nytt.</li>
    </ol>
    <p>Lim bare nøkkelen inn i Cloudflare. Fram til det er gjort, kan du endre innholdet i <a href="https://app.pagescms.org/github/sveinsa/Laviso_hjemmeside/main">Pages CMS</a>.</p>
  </section>
);

function App() {
  const [filer, setFiler] = useState<Fil[] | null>(null), [oppsett, setOppsett] = useState(false), [klar, setKlar] = useState(!nokkel), [feil, setFeil] = useState('');
  const [hash, setHash] = useState(location.hash.slice(1)), [sok, setSok] = useState('');
  const [ute, setUte] = useState<{ commit: string; tid: number; ferdig?: boolean } | null>(null);
  const nye = useRef<Nye>(new Map()), bib = useRef<string[] | null>(null), rort = useRef(false), [, tegn] = useState(0);
  const last = async () => { const d = await api('alt'); setOppsett(!!d.mangler); setFiler(d.filer ?? []); };
  useEffect(() => { if (nokkel) last().catch((e) => { if (e.status === 401) glem(); setFeil(e.message); }).finally(() => setKlar(true)); }, []);
  useEffect(() => {
    let gammel = location.hash;
    const h = () => { if (rort.current && !confirm('Du har endringer som ikke er lagret. Vil du forkaste dem?')) { history.replaceState(null, '', gammel || '#'); return; } rort.current = false; gammel = location.hash; setHash(decodeURIComponent(location.hash.slice(1))); setSok(''); if (!/^#bruksanvisning:/.test(gammel)) scrollTo({ top: 0, behavior: 'instant' }); };
    const u = (e: BeforeUnloadEvent) => { if (rort.current) e.preventDefault(); };
    addEventListener('hashchange', h); addEventListener('beforeunload', u); return () => { removeEventListener('hashchange', h); removeEventListener('beforeunload', u); };
  }, []);
  // Følger med til nettsiden er bygget med endringen
  useEffect(() => {
    if (!ute || ute.ferdig) return;
    const t = setInterval(() => api('status').then(({ bygget: b }) => { if (b.commit === ute.commit || b.tid > ute.tid + 60_000) setUte({ ...ute, ferdig: true }); }).catch(() => {}), 10_000);
    return () => clearInterval(t);
  }, [ute]);

  if (!klar) return <p>Åpner …</p>;
  if (!filer) return <>{feil && <p role="alert" className="mb-5 text-[#a3271b]">{feil}</p>}<Innlogging inn={last} /></>;
  const ga = (til: string) => { location.hash = til; };
  const [navn, hvilken] = hash.split(':'), s = SKJEMA.find((x) => x.name === navn);
  const ctx = {
    nye: nye.current, bibliotek: async () => (bib.current ??= (await api('bilder')).bilder as string[]),
    leggTil: async (f: File) => { const d = await krymp(f), b = `bilder/${navn === 'produkter' ? 'butikk/' : ''}${slug(f.name.replace(/\.\w+$/, '')) || 'bilde'}-${Math.random().toString(36).slice(2, 6)}.jpg`; nye.current.set(b, d); tegn((n) => n + 1); return b; },
  };
  const stat = ute && <p role="status" className={`mb-5 rounded-lg px-4 py-3 ${ute.ferdig ? 'bg-[#dcebd2] text-blekk' : 'bg-blekk text-white'}`}>{ute.ferdig ? <>Endringen er ute. <a href="../" className="underline underline-offset-4">Se nettsiden</a></> : 'Lagret. Endringen er på nettsiden om et par minutter. Du kan fortsette å jobbe.'}</p>;
  let side: ReactNode;
  if (navn === 'bruksanvisning') side = <Bruksanvisning del={hvilken} />;
  else if (!s || (s.type === 'collection' && !hvilken)) {
    if (!s) side = (
      <>
        <h1 className="text-3xl text-blekk">Hva vil du gjøre?</h1>
        {oppsett && <div className="mt-6"><Oppsett /></div>}
        {!oppsett && <div className="mt-6 flex flex-wrap gap-3"><a href="#aktuelt:ny" className={sort}><Plus size={18} />Skriv en nyhet</a><a href="#produkter:ny" className={sort}><Plus size={18} />Legg til en vare</a></div>}
        <ul className="mt-7 divide-y divide-[#d6d2c6] rounded-xl bg-white">
          {[...(oppsett ? [] : [...SKJEMA].sort((a, b) => Number(b.type === 'collection') - Number(a.type === 'collection')).map((x) => [`#${x.name}`, x.label])), ['../ordrer/', 'Ordrer og lager'], ['#bruksanvisning', 'Bruksanvisning og flytskjema'], ['https://drive.google.com/drive/folders/1LoRK6yGPm88XWR5ZUlUjNpBZ1i5XXcam', 'Galleriet (Google Drive)'], ['../', 'Se nettsiden']].map(([til, t]) => <li key={til}><a href={til} className="flex min-h-14 items-center px-5 text-lg text-blekk hover:underline underline-offset-4">{t}</a></li>)}
        </ul>
        <button type="button" onClick={() => { glem(); location.hash = ''; location.reload(); }} className={`${kn} mt-7`}>Logg ut</button>
      </>
    );
    else {
      const nyhet = s.name === 'aktuelt';
      const l = filer.filter((f) => fra(f) === s && String(f.data.tittel ?? '').toLowerCase().includes(sok.toLowerCase())).sort((a, b) => (nyhet ? String(b.data.dato).localeCompare(String(a.data.dato)) : (a.data.rekkefolge ?? 100) - (b.data.rekkefolge ?? 100)));
      side = (
        <>
          <a href="#" className="inline-flex min-h-11 items-center gap-2 text-blekk"><ArrowLeft size={18} />Alt innhold</a>
          <h1 className="mt-2 text-3xl text-blekk">{s.label}</h1>
          <div className="mt-5 flex flex-wrap gap-3"><a href={`#${s.name}:ny`} className={sort}><Plus size={18} />{nyhet ? 'Skriv en nyhet' : 'Legg til en vare'}</a><input type="search" value={sok} onChange={(e) => setSok(e.target.value)} placeholder="Søk" aria-label="Søk" className={`${rute} min-h-12 max-w-60 flex-1`} /></div>
          <ul className="mt-5 divide-y divide-[#d6d2c6] rounded-xl bg-white">{l.map((f) => <li key={f.sti}><a href={`#${s.name}:${f.sti}`} className="flex items-center gap-4 p-3 text-blekk"><Mini b={nyhet ? f.data.bilde : f.data.bilder?.[0]} k="size-16 shrink-0" /><span className="min-w-0"><span className="block font-semibold leading-snug">{f.data.tittel}</span><span className="text-[15px]">{[nyhet ? f.data.dato && new Date(`${String(f.data.dato).slice(0, 10)}T12:00`).toLocaleDateString('nb-NO', { day: 'numeric', month: 'long', year: 'numeric' }) : f.data.pris ? `${f.data.pris} kr` : '', f.data.skjult && 'skjult', f.data.utsolgt && 'kan ikke bestilles'].filter(Boolean).join(', ')}</span></span></a></li>)}</ul>
          {!l.length && <p className="mt-5">Ingen treff.</p>}
        </>
      );
    }
  } else {
    const ny = hvilken === 'ny', i = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Oslo' });
    const fil = ny ? { sti: `${s.path}/`, sha: null, data: s.name === 'aktuelt' ? { tittel: '', dato: i } : { tittel: '' }, tekst: '' } : filer.find((f) => (s.type === 'file' ? f.sti === s.path : f.sti === hvilken));
    side = fil ? <Redigering key={`${hash}${fil.sha}`} fil={fil as Fil} urort={(r) => { rort.current = r; }} tilbake={() => ga(s.type === 'collection' ? s.name : '')} lagret={(f, svar) => {
      rort.current = false; if (f) for (const b of nye.current.keys()) if (JSON.stringify(f.data).includes(b) && bib.current && !bib.current.includes(b)) bib.current.push(b);
      setFiler([...filer.filter((x) => x.sti !== (f?.sti ?? fil.sti)), ...(f ? [f] : [])]); setUte({ commit: svar.commit, tid: Date.now() }); ga(s.type === 'collection' ? s.name : ''); scrollTo(0, 0);
    }} /> : <p>Finner ikke denne. <a href="#" className="underline">Gå til oversikten</a></p>;
  }
  return <Bilder.Provider value={ctx}>{stat}{side}</Bilder.Provider>;
}

createRoot(document.getElementById('root')!).render(<main className="lys min-h-screen px-5 pt-8 pb-20"><div className="mx-auto max-w-[720px]"><App /></div></main>);
