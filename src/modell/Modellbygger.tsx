// Kunden laster opp en modell eller limer inn en lenke, og får prisen med en gang.
import { useEffect, useMemo, useRef, useState, type DragEvent, type FormEvent } from 'react';
import { Upload } from 'lucide-react';
import { apningsdag, kr, portoFor, prisdeler, venter, type Bestilt, type Vare } from '../../delt/butikk';
import { BIT, FLERE, lesModell, MAKS_BITER, MAKS_CM, RETTER, vekt, type Modell, type Rett } from '../../delt/modell';
import { bilde, butikk, rot } from '../innhold';
import { Prisboks } from '../Prisboks';
import { Valg } from '../skilt/Valg';
import { Vis3D, type Del } from '../vis3d';
import { hent, lagre, rydd } from './lagring';
import { lesFil, MAKS_MB, type Lest } from './les';

const felt = 'mt-1.5 block w-full min-h-12 rounded-md border border-[#777b73] bg-[#262924] px-4 py-2.5 font-normal text-white';
const tilTall = (s: string) => Number(s.replace(/\s/g, '').replace(',', '.'));
const BYTES = (BIT / 4) * 3;
const tilBase64 = (d: Uint8Array) => { let s = ''; for (let i = 0; i < d.length; i += 8192) s += String.fromCharCode(...d.subarray(i, i + 8192)); return btoa(s); };

/** Trekantene midtstilt, med flate sider */
function lagDel(p: Float32Array): { del: Del; radius: number } {
  const lav = [Infinity, Infinity, Infinity], hoy = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < p.length; i++) { const j = i % 3; if (p[i] < lav[j]) lav[j] = p[i]; if (p[i] > hoy[j]) hoy[j] = p[i]; }
  const m = lav.map((x, j) => (x + hoy[j]) / 2), pos = new Float32Array(p.length), norm = new Float32Array(p.length);
  for (let i = 0; i < p.length; i += 9) {
    for (let k = 0; k < 9; k++) pos[i + k] = p[i + k] - m[k % 3];
    const u = [p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]], w = [p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]];
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(n[0], n[1], n[2]) || 1;
    for (let k = 0; k < 9; k++) norm[i + k] = n[k % 3] / l;
  }
  return { del: { pos, norm }, radius: Math.hypot(...hoy.map((x, j) => x - lav[j])) / 2 || 1 };
}

export function Modellbilde({ v, b }: { v: Vare; b: Bestilt }) {
  const [src, setSrc] = useState('');
  useEffect(() => { if (b.filId) hent(b.filId).then((x) => x?.bilde && setSrc(`data:image/png;base64,${x.bilde}`)).catch(() => {}); }, [b.filId]);
  return <img src={src || bilde(v.bilder[0])} alt={src ? 'Modellen din' : ''} className={`w-full aspect-[4/3] rounded ${src ? 'object-contain bg-[#cfccc4]' : 'object-cover bg-[#282b26]'}`} />;
}

/** Sender valgene, og så filen i biter. Gir id-en ordren viser til. */
export async function sendModell(b: Bestilt, api: (sti: string, kropp?: unknown) => Promise<any>): Promise<string> {
  const f = b.filId ? await hent(b.filId).catch(() => undefined) : undefined;
  if (b.modell?.kilde === 'fil' && !f) throw new Error('Modellfilen finnes ikke lenger i nettleseren. Fjern modellen fra handlekurven, og last den opp på nytt.');
  const { id } = await api('skilt', { id: b.id, modell: b.modell, bilde: f?.bilde ?? '' });
  for (let nr = 0; f && nr < b.modell!.biter; nr++) {
    const s = await fetch(`${rot}api/skilt/${id}/${nr}`, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: tilBase64(f.data.subarray(nr * BYTES, (nr + 1) * BYTES)) });
    if (!s.ok) throw new Error((await s.json().catch(() => null))?.feil ?? 'Modellen ble ikke sendt. Prøv igjen.');
  }
  return id;
}

export default function Modellbygger({ v, leggI, kurv }: { v: Vare; leggI: (b: Bestilt) => void; kurv: Bestilt[] }) {
  const [kilde, setKilde] = useState<Modell['kilde']>('fil');
  const [fil, setFil] = useState<{ navn: string; data: Uint8Array; lest: Lest }>();
  const [feil, setFeil] = useState(''), [leser, setLeser] = useState(false), [over, setOver] = useState(false);
  const [lenke, setLenke] = useState(''), [gram, setGram] = useState(''), [storst, setStorst] = useState('');
  const [skala, setSkala] = useState('100'), [farge, setFarge] = useState(v.farger[0]?.navn ?? ''), [eks, setEks] = useState('1');
  const [rett, setRett] = useState<Rett>(), [godtatt, setGodtatt] = useState(false);
  const [forsok, setForsok] = useState(false), [lagt, setLagt] = useState(false), [lagrer, setLagrer] = useState(false), [utenGl, setUtenGl] = useState(false);
  const lerret = useRef<HTMLCanvasElement>(null), vis = useRef<Vis3D>(null), inn = useRef<HTMLInputElement>(null);
  const er3mf = !!fil && /\.3mf$/i.test(fil.navn), kanFlere = kilde === 'lenke' || er3mf;
  const sk = tilTall(skala) / 100, skOk = sk >= 0.01 && sk <= 100;

  // Alt unntatt rettighetene, så prisen vises før kunden har svart på dem
  const utkast = useMemo(() => {
    const felles = { kilde, lenke, farge, eks: tilTall(eks), stk: 1, biter: 0, zip: false };
    if (kilde === 'lenke') { const m = tilTall(storst); return { ...felles, navn: '', skala: 100, gram: tilTall(gram), maal: [m, m * 0.6, m * 0.6] }; }
    if (!fil) return undefined;
    const { volum, flate, maal, stk } = fil.lest, s = skOk ? sk : NaN;
    return { ...felles, navn: fil.navn, skala: s * 100, stk, gram: vekt(volum * s ** 3, flate * s * s), maal: maal.map((x) => x * s), zip: !er3mf };
  }, [kilde, lenke, farge, eks, storst, gram, fil, sk, skOk, er3mf]);
  const utenRett = utkast && lesModell({ ...utkast, lenke: kilde === 'lenke' ? lenke || 'https://eksempel.no/' : '', rett: 'egen', godtatt: true }, v.farger);
  const tomLenke = kilde === 'lenke' && (!gram || !storst), prisfeil = tomLenke ? '' : typeof utenRett === 'string' ? utenRett : '';
  const klar = typeof utenRett === 'object' && !tomLenke ? utenRett : undefined;
  const ferdig = utkast ? lesModell({ ...utkast, rett, godtatt }, v.farger) : 'Last opp en modell først.';
  const deler = klar ? prisdeler(v, { modell: klar }) : [], sum = deler.reduce((s, [, o]) => s + o, 0);
  const endret = () => setLagt(false);

  useEffect(() => {
    try { vis.current = new Vis3D(lerret.current!, true); vis.current.styr(); vis.current.x = -1.15; } catch { setUtenGl(true); }
    return () => { vis.current?.slutt(); vis.current = null; };
  }, []);
  const form = useMemo(() => fil && lagDel(fil.lest.pos), [fil]);
  useEffect(() => { if (form) { const l = lerret.current!; l.width = 1400; l.height = 1000; vis.current?.sett([{ ...form.del, farge: v.farger.find((f) => f.navn === farge)?.hex ?? '#e9e7e1' }], form.radius * 1.04); } }, [form, farge, utenGl]);

  const ta = async (f?: File) => {
    if (!f) return;
    setFeil(''); setLeser(true); endret(); setSkala('100');
    if (inn.current) inn.current.value = '';
    try {
      if (/\.(step|stp|f3d|blend|sldprt|igs|iges)$/i.test(f.name)) throw new Error('Lagre modellen som STL eller 3MF i 3D-programmet ditt, og last den opp på nytt.');
      if (!/\.(stl|3mf|obj)$/i.test(f.name)) throw new Error('Filen må være STL, 3MF eller OBJ.');
      if (f.size > MAKS_MB * 1e6) throw new Error(`Filen er for stor. Den kan være opptil ${MAKS_MB} MB.`);
      await new Promise((r) => setTimeout(r, 30)); // la «Leser modellen» komme på skjermen
      const b = await f.arrayBuffer(), lest = lesFil(f.name, b);
      if (!lest.tett) throw new Error('Modellen har hull eller flater som er feil vendt, så prisen kan ikke beregnes. Reparer den i 3D-programmet ditt, eller be om pris.');
      if (!/\.3mf$/i.test(f.name) && farge === FLERE) setFarge(v.farger[0]?.navn ?? '');
      setFil({ navn: f.name, data: new Uint8Array(b), lest });
    } catch (e) { setFil(undefined); setFeil((e as Error).message); }
    setLeser(false);
  };
  const slipp = (e: DragEvent) => { e.preventDefault(); setOver(false); ta(e.dataTransfer.files[0]); };

  const send = async (e: FormEvent) => {
    e.preventDefault(); setForsok(true); setFeil('');
    if (typeof ferdig === 'string' || lagrer) return;
    if (kilde === 'lenke') { leggI({ id: v.id, antall: 1, modell: ferdig }); setLagt(true); return; }
    setLagrer(true);
    try {
      const { zipSync } = await import('fflate');
      const data = er3mf ? fil!.data : zipSync({ [ferdig.navn]: fil!.data }, { level: 6 }), biter = Math.ceil(data.length / BYTES);
      if (biter > MAKS_BITER) throw new Error('Filen er for stor til å sendes herfra. Lagre modellen med færre detaljer, eller be om pris.');
      let png = '';
      if (vis.current) { const l = lerret.current!, u = document.createElement('canvas'); vis.current.tegn(); u.width = 800; u.height = 571; const c = u.getContext('2d')!; c.fillStyle = '#cfccc4'; c.fillRect(0, 0, 800, 571); c.drawImage(l, 0, 0, 800, 571); png = u.toDataURL('image/png').split(',')[1]; if (png.length > 690_000) png = ''; }
      const filId = [...crypto.getRandomValues(new Uint8Array(8))].map((x) => x.toString(16).padStart(2, '0')).join('');
      await rydd(kurv.map((x) => x.filId ?? '')).catch(() => {});
      await lagre(filId, { data, bilde: png }).catch(() => { throw new Error('Nettleseren har ikke plass til filen. Prøv uten privat vindu, eller be om pris.'); });
      leggI({ id: v.id, antall: 1, modell: { ...ferdig, biter }, filId }); setLagt(true);
    } catch (x) { setFeil((x as Error).message); }
    setLagrer(false);
  };
  const beOmPris = () => { try { sessionStorage.setItem('laviso-melding', `Hei! Jeg ønsker pris på print av en modell.\n\nModell: ${kilde === 'lenke' && lenke ? lenke : fil?.navn ?? '(lenke eller filnavn)'}\nStørrelse: \nFarge: ${farge}\nAntall: ${eks}\n`); } catch { /* skjemaet åpnes da tomt */ } };
  const cm = (n: number) => String(n).replace('.', ',');
  const melding = feil || prisfeil;

  return (
    <div className="mt-6 grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-x-16 gap-y-6 items-start">
      <div className="min-w-0 lg:sticky lg:top-24">
        <div onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { setKilde('fil'); slipp(e); }}
          className={`relative w-full aspect-[7/5] rounded-md overflow-hidden ${fil && kilde === 'fil' ? 'bg-[linear-gradient(135deg,#d9d6cf,#b5b2aa)]' : `border-2 border-dashed ${over ? 'border-white bg-[#2f332c]' : 'border-[#777b73] bg-[#22251f]'}`}`}>
          <canvas ref={lerret} tabIndex={fil && kilde === 'fil' ? 0 : -1} role="img" aria-label="Modellen i 3D. Dra for å snu den, eller bruk piltastene." className={`absolute inset-0 size-full object-contain ${fil && kilde === 'fil' && !utenGl ? '' : 'invisible'}`} />
          {fil && kilde === 'fil' ? (utenGl ? <p className="absolute inset-0 grid place-items-center p-6 text-center text-[#33362f]">3D-visning støttes ikke i denne nettleseren. Prisen er likevel beregnet.</p> : <span className="absolute left-3 bottom-2.5 text-[14px] text-[#33362f] pointer-events-none">Dra for å snu modellen</span>)
            : <div className="absolute inset-0 grid place-content-center justify-items-center gap-3 p-6 text-center text-white">
              {leser ? <p role="status">Leser modellen …</p> : <>
                <Upload size={34} aria-hidden="true" />
                <p className="text-xl font-semibold">Slipp modellen her</p>
                <button type="button" onClick={() => { setKilde('fil'); inn.current?.click(); }} className="knapp fylt">Velg fil</button>
                <p className="text-[15px] text-[#b4b8b0]">STL, 3MF eller OBJ, opptil {MAKS_MB} MB</p>
              </>}
            </div>}
        </div>
        <input ref={inn} type="file" accept=".stl,.3mf,.obj" aria-label="Velg modellfil" className="sr-only" tabIndex={-1} onChange={(e) => ta(e.target.files?.[0])} />
        {fil && kilde === 'fil' && (
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-5 gap-y-1">
            <p className="min-w-0 break-all text-white">{fil.navn}</p>
            <button type="button" onClick={() => inn.current?.click()} className="min-h-11 text-white underline underline-offset-4 cursor-pointer">Bytt fil</button>
          </div>
        )}
        {klar && kilde === 'fil' && <p>{klar.maal.map(cm).join(' × ')} cm, ca. {klar.gram} g{fil!.lest.stk > 1 && `. Filen har ${fil!.lest.stk} deler, og målet gjelder den største.`}</p>}
        <p role="alert" className="mt-2 text-[#ff8a7d] empty:hidden">{melding}</p>
        {(melding || (kilde === 'lenke' && tomLenke)) && <p className="mt-1">{melding ? '' : 'Vet du ikke vekten? '}<a href={`${rot}#kontakt`} onClick={beOmPris} className="text-white underline underline-offset-4">Be om pris</a></p>}
      </div>

      <form onSubmit={send} noValidate className="min-w-0">
        <h1 className="text-white text-[34px] md:text-[44px]">{v.tittel}</h1>
        <p className="mt-3 text-2xl text-white" aria-live="polite">{klar ? kr(sum) : `Fra ${kr(v.ore)}`}</p>
        <Valg navn="kilde" tittel="Hvor er modellen?" valg={[['fil', 'Jeg har en fil'], ['lenke', 'Jeg har en lenke']]} verdi={kilde} sett={(x) => { setKilde(x); setFeil(''); endret(); }} />
        {kilde === 'lenke' ? (
          <div className="mt-4 grid grid-cols-2 gap-4 font-semibold text-white">
            <label className="col-span-2">Lenke til modellen<input type="url" value={lenke} onChange={(e) => { setLenke(e.target.value); endret(); }} placeholder="https://" className={felt} /></label>
            <label>Vekt i gram<input inputMode="decimal" value={gram} onChange={(e) => { setGram(e.target.value); endret(); }} className={felt} /></label>
            <label>Største mål i cm<input inputMode="decimal" value={storst} onChange={(e) => { setStorst(e.target.value); endret(); }} className={felt} /></label>
            <p className="col-span-2 text-[15px] font-normal text-[#b4b8b0]">Vekten står ofte ved utskriftsprofilen på siden, for eksempel på MakerWorld og Printables. Du kan også laste ned filen der, og laste den opp her for å få vekten beregnet.</p>
          </div>
        ) : fil && (
          <label className="mt-6 block font-semibold text-white">Størrelse i prosent<input inputMode="decimal" value={skala} onChange={(e) => { setSkala(e.target.value); endret(); }} className={`${felt} max-w-36`} /><span className="mt-1.5 block text-[15px] font-normal text-[#b4b8b0]">100 er størrelsen i filen. Ingen side kan være over {MAKS_CM} cm.</span></label>
        )}
        <fieldset className="mt-7">
          <legend className="font-semibold text-white">Farge</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {[...v.farger, ...(kanFlere ? [{ navn: FLERE, hex: '' }] : [])].map((f) => (
              <label key={f.navn} className={`inline-flex items-center gap-2 rounded-md border px-3 py-2 cursor-pointer has-focus-visible:outline-2 outline-offset-2 outline-white ${f.navn === farge ? 'bg-white text-black border-white' : 'border-[#777b73] text-white hover:border-white'}`}>
                <input type="radio" name="farge" className="sr-only" checked={f.navn === farge} onChange={() => { setFarge(f.navn); endret(); }} />{f.hex && <span aria-hidden="true" className="size-4 rounded-full border border-[#8d8f88]" style={{ background: f.hex }} />}{f.navn}
              </label>
            ))}
          </div>
          <p className="mt-2 text-[15px]">{farge === FLERE && venter(v.apnerFarger) ? `Print i flere farger kan bestilles fra ${apningsdag(v.apnerFarger)}. Velg én farge for å bestille nå.` : farge === FLERE ? 'Opptil fire farger, slik de er lagt inn i 3MF-filen eller vist på siden. Du får beskjed hvis en farge må byttes.' : 'Flere farger i samme print krever en 3MF-fil eller en lenke.'}</p>
        </fieldset>
        <label className="mt-7 block font-semibold text-white">Antall eksemplarer<input type="number" min={1} max={50} value={eks} onChange={(e) => { setEks(e.target.value); endret(); }} className={`${felt} max-w-36`} /></label>

        <fieldset className="mt-7">
          <legend className="font-semibold text-white">Hvem har laget modellen?</legend>
          {(Object.entries(RETTER) as [Rett, string][]).map(([id, n]) => <label key={id} className="mt-2 flex gap-3 cursor-pointer"><input type="radio" name="rett" checked={rett === id} onChange={() => { setRett(id); endret(); }} className="mt-1 size-5 shrink-0 accent-gronn" /><span className="text-white">{n}</span></label>)}
          {kilde === 'fil' && rett && rett !== 'egen' && <label className="mt-3 block font-semibold text-white">Lenke til modellen {rett === 'avtale' && <span className="font-normal">(valgfritt)</span>}<input type="url" value={lenke} onChange={(e) => { setLenke(e.target.value); endret(); }} placeholder="https://" className={felt} /></label>}
          <label className="mt-4 flex gap-3 cursor-pointer"><input type="checkbox" checked={godtatt} onChange={(e) => { setGodtatt(e.target.checked); endret(); }} className="mt-1 size-5 shrink-0 accent-gronn" /><span>Jeg har rett til å få modellen printet mot betaling, og den er ikke et våpen eller en del til et våpen.</span></label>
        </fieldset>

        {klar && <Prisboks deler={deler} frakt={portoFor(v, butikk, undefined, sum, klar).ore} til={v.etter ? [v.etter] : []} />}
        <div className="mt-6">
          {lagt ? <a href="#kurv" className="knapp fylt">Gå til handlekurven</a> : <button disabled={lagrer} className="knapp fylt disabled:opacity-50">{lagrer ? 'Lagrer …' : 'Legg i handlekurven'}</button>}
          <p role="status" className={`mt-3 min-h-7 ${forsok && !lagt && typeof ferdig === 'string' ? 'text-[#ff8a7d]' : ''}`}>{lagt ? 'Lagt i handlekurven.' : forsok && typeof ferdig === 'string' ? ferdig : ''}</p>
        </div>
      </form>
    </div>
  );
}
