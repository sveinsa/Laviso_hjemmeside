// Regler og oppsett for stedsnavnskilt og visningsskilt. Brukes av byggeren og av serveren, så størrelse og pris alltid blir lik.
// Målene følger Vegvesenets tegninger og er i enheten H, høyden på de store bokstavene.
import bredder from './trafikkbredder.json';

export const VEITYPER = { sted: 'Stedsnavn', vegviser: 'Vegviser med spiss', tavle: 'Tavle med piler', avstand: 'Avstandsskilt' } as const;
export type Veitype = keyof typeof VEITYPER;
export const VEIBUNN = { gul: 'Gul', bla: 'Blå', hvit: 'Hvit', brun: 'Brun' } as const;
export type Veibunn = keyof typeof VEIBUNN;
export const BUNNOM: Record<Veibunn, string> = { gul: 'Vanlig veg', bla: 'Motorveg', hvit: 'Bedrift og lokale mål', brun: 'Severdighet og tur' };
export const PILER = { venstre: 'Til venstre', opp: 'Rett fram', hoyre: 'Til høyre', svingv: 'Sving til venstre', svingh: 'Sving til høyre', skrav: 'Skrått til venstre', skrah: 'Skrått til høyre', ned: 'Ned' } as const;
export type Pil = keyof typeof PILER;
export const SYMBOLGRUPPER: Record<string, Record<string, string>> = {
  Reise: { parkering: 'Parkering', phus: 'Parkeringshus', motorveg: 'Motorveg', bilveg: 'Motortrafikkveg', bomveg: 'Bomveg', fly: 'Lufthavn', helikopter: 'Helikopter', buss: 'Buss', tog: 'Tog', ferje: 'Bilferje', havn: 'Godshavn' },
  Steder: { kirke: 'Kirke', industri: 'Industri', handel: 'Kjøpesenter', svomming: 'Svømmehall', alpint: 'Alpinanlegg', hopp: 'Hoppbakke', ski: 'Skistadion', golf: 'Golfbane' },
  Opplevelser: { severdighet: 'Severdighet', museum: 'Museum', utsikt: 'Utsikt', bad: 'Badeplass', fiske: 'Fiskeplass', tur: 'Turløype', skitur: 'Skiløype', sykkel: 'Sykkelløype', gardsmat: 'Gardsmat' },
};
export const VEISYMBOL: Record<string, string> = Object.assign({}, ...Object.values(SYMBOLGRUPPER));
/** Fargene et symbol har i tillegg til skiltet selv */
export const symbolfarger = (id: string) => (Object.hasOwn(SYMBOLGRUPPER.Opplevelser, id) ? ['Hvit', 'Brun'] : id === 'bomveg' ? ['Blå', 'Hvit', 'Svart'] : ['parkering', 'phus', 'motorveg', 'bilveg'].includes(id) ? ['Blå', 'Hvit'] : ['Hvit', 'Svart']);
export const VEGER = { e: 'Europaveg', r: 'Riksveg', f: 'Fylkesveg' } as const;
export const VEIFESTER = { uten: 'Uten hull', skruer: 'Skruehull', tape: 'Spor til tape' } as const;

export interface Veilinje { t: string; /** Pilen hører til denne linjen og linjene under, fram til neste pil */ pil?: Pil; sym?: string; km?: string; veg?: { k: keyof typeof VEGER; nr: string } }
export interface Veiskilt { type: Veitype; bunn: Veibunn; /** Veien spissen peker på en vegviser */ retning: 'v' | 'h'; linjer: Veilinje[]; feste: keyof typeof VEIFESTER }

export const MAKS_VEILINJER = 6, MAKS_VEITEGN = 26, VEI_MIN = 8, VEI_MAKS = 25, /** Et hjørne av byggeplaten er opptatt, så høyden må være mindre enn bredden */ VEI_HOYDE = 195, MIN_H = 5.5;
export const VEIIDEER: { navn: string; s: Omit<Veiskilt, 'feste'> }[] = [
  { navn: 'Byåsen', s: { type: 'sted', bunn: 'bla', retning: 'h', linjer: [{ t: 'Byåsen' }] } },
  { navn: 'Trondheim', s: { type: 'tavle', bunn: 'gul', retning: 'h', linjer: [{ t: '', pil: 'opp', veg: { k: 'e', nr: '6' } }, { t: 'Trondheim' }, { t: 'Lerkendal', pil: 'venstre' }, { t: 'Bymarka', pil: 'hoyre', sym: 'ski' }] } },
  { navn: 'Hell', s: { type: 'vegviser', bunn: 'gul', retning: 'v', linjer: [{ t: 'Hell', km: '32' }] } },
  { navn: 'Trøndelag', s: { type: 'avstand', bunn: 'gul', retning: 'h', linjer: [{ t: 'Røros', km: '155' }, { t: 'Steinkjer', km: '120' }, { t: 'Oppdal', km: '118' }] } },
  { navn: 'Skistua', s: { type: 'vegviser', bunn: 'brun', retning: 'h', linjer: [{ t: 'Skistua', sym: 'skitur' }] } },
  { navn: 'Sofakroken', s: { type: 'sted', bunn: 'bla', retning: 'h', linjer: [{ t: 'Sofakroken' }] } },
  { navn: 'Kaffe', s: { type: 'tavle', bunn: 'gul', retning: 'h', linjer: [{ t: 'Kaffe', pil: 'opp' }, { t: 'Husarbeid', pil: 'venstre', km: '42' }, { t: 'Godstolen', pil: 'hoyre' }] } },
  { navn: 'Fredag', s: { type: 'avstand', bunn: 'gul', retning: 'h', linjer: [{ t: 'Kjøleskapet', km: '0,1' }, { t: 'Fredag', km: '5' }, { t: 'Ferie', km: '187' }] } },
  { navn: 'Utedoen', s: { type: 'vegviser', bunn: 'brun', retning: 'v', linjer: [{ t: 'Utedoen', sym: 'utsikt' }] } },
];

const B = bredder as Record<string, number>;
/** Avstanden mellom to tegn, fra Vegvesenets tabell for H = 350 mm */
const AVSTAND: [string, number[]][] = [['amå', [56, 77, 66, 35, 56]], ['beopsæz', [45, 66, 56, 24, 45]], ['ck', [24, 45, 24, 3, 24]], ['dgljq', [66, 87, 66, 35, 66]], ['f', [24, 35, 24, -3, 24]], ['hn', [56, 77, 56, 24, 56]], ['iu', [66, 77, 66, 35, 66]], ['r', [3, 24, 14, -14, 14]], ['tw', [45, 56, 45, 14, 45]], ['vxy', [35, 56, 35, 3, 35]], ['ø', [56, 66, 56, 24, 56]], ['A', [35, 56, 45, 3, 24]], ['BJU', [66, 77, 66, 35, 56]], ['CVX', [24, 45, 24, 3, 24]], ['DOGQRØ', [56, 77, 56, 24, 56]], ['EÆPW', [35, 45, 35, 3, 35]], ['FKL', [14, 35, 24, -3, 24]], ['HIMN', [66, 87, 77, 45, 66]], ['SZ', [45, 66, 45, 14, 35]], ['TÅ', [14, 24, 14, -14, 35]], ['Y', [3, 14, 3, -24, 3]]];
const TALL: [string, number[]][] = [['2901', [35, 66, 56, 66, 77]], ['368', [56, 56, 45, 56, 66]], ['4', [56, 45, 35, 56, 56]], ['5', [66, 45, 35, 56, 66]], ['7', [45, 45, 3, 56, 45]]];
const TIL = ['acdoqså', 'bhklinprmuBDEFHIKLMNPRU', 'egæøzCGOQSØÆ', 'jJ', 'vxtywfAVWXYTÅZ'], TILTALL = ['12', '3', '47', '589', '60'];
const grunn = (c: string) => (c === 'Å' || c === 'å' ? c : c.normalize('NFD')[0]);
function luft(a: string, b: string) {
  const finn = (r: [string, number[]][], k: string[], x: string, y: string) => { const i = k.findIndex((s) => s.includes(y)), n = r.find(([s]) => s.includes(x))?.[1][i]; return n === undefined ? undefined : n / 350; };
  if (/\d/.test(a) && /\d/.test(b)) return finn(TALL, TILTALL, a, b)!;
  return finn(AVSTAND, TIL, grunn(a), grunn(b)) ?? (/[.,]/.test(b) ? 0.09 : 0.15);
}
/** Plasserer tegnene på en linje. x og bredde er i H. */
export function settTekst(t: string): { tegn: { c: string; x: number }[]; b: number } {
  const tegn: { c: string; x: number }[] = []; let x = 0, forrige = '';
  for (const c of t) {
    if (c === ' ') { x += 5 / 7; forrige = ''; continue; }
    if (forrige) x += luft(forrige, c);
    tegn.push({ c, x }); x += (B[c] ?? 600) / 1000; forrige = c;
  }
  return { tegn, b: x };
}
export const kanSettes = (t: string) => [...t].find((c) => c !== ' ' && !Object.hasOwn(B, c));

export type Veidel = { slag: 'tekst'; t: string; x: number; y: number; k: number } | { slag: 'symbol'; id: string; x: number; y: number } | { slag: 'veg'; k: keyof typeof VEGER; nr: string; x: number; y: number; b: number } | { slag: 'pil'; pil: Pil; x: number; y: number };
export interface Veioppsett { /** Alt i mm, med origo øverst til venstre */ b: number; h: number; H: number; felt: { y: number; h: number }[]; deler: Veidel[]; spiss: '' | 'v' | 'h'; skruer: [number, number][] }
const BOKS = 12 / 7, GAP = 4 / 7, SKRUPLASS = 12;
export const vegtekst = (v: NonNullable<Veilinje['veg']>) => (v.k === 'e' ? `E ${v.nr}` : v.nr);
const vegbredde = (v: NonNullable<Veilinje['veg']>) => Math.max(BOKS, settTekst(vegtekst(v)).b * 0.86 + 0.92);

/** Setter opp skiltet i en bredde. Høyden følger av innholdet, slik som på veien. */
export function veioppsett(s: Veiskilt, bredde: number): Veioppsett {
  // Hvert felt har sin egen kant. Bare tavler har flere.
  const grupper: Veilinje[][] = [];
  for (const l of s.linjer) if (!grupper.length || (s.type === 'tavle' && l.pil)) grupper.push([l]); else grupper.at(-1)!.push(l);
  const spiss = s.type === 'vegviser' ? s.retning : '';
  const rader = grupper.map((g) => {
    const pil = s.type === 'tavle' ? g[0].pil : undefined, hoyre = !!pil && ['hoyre', 'skrah', 'svingh'].includes(pil);
    const linjer = g.map((l) => {
      const d: { slag: 'veg' | 'tekst' | 'symbol'; b: number; l: Veilinje }[] = [];
      if (l.veg) d.push({ slag: 'veg', b: vegbredde(l.veg), l });
      if (l.t) d.push({ slag: 'tekst', b: settTekst(l.t).b, l });
      if (l.sym) d.push({ slag: 'symbol', b: BOKS, l });
      return { l, d, b: d.reduce((n, x) => n + x.b, 0) + GAP * Math.max(0, d.length - 1), km: l.km ? settTekst(l.km).b : 0, boks: !!(l.veg || l.sym) };
    });
    const navn = Math.max(...linjer.map((x) => x.b)), km = Math.max(...linjer.map((x) => x.km)), midt: number[] = [];
    linjer.forEach((x, i) => midt.push(i ? midt[i - 1] + (s.type === 'sted' && !x.boks && !linjer[i - 1].boks ? 12 / 7 : 2) : 9 / 7));
    const kantV = linjer.some((x) => x.d[0]?.slag !== 'tekst') ? 4.5 / 7 : 6 / 7, kantH = linjer.some((x) => !x.km && x.d.at(-1)?.slag !== 'tekst') && !km ? 4.5 / 7 : 6 / 7;
    const venstre = spiss === 'v' ? 21.5 / 7 : pil && !hoyre ? 19 / 7 : kantV, til = spiss === 'h' ? 21.5 / 7 : hoyre ? 19 / 7 : kantH;
    return { pil, hoyre, linjer, navn, km, midt, venstre, til, innhold: navn + (km ? 6 / 7 + km : 0), h: midt.at(-1)! + 10 / 7 };
  });
  const hoyde = rader.reduce((n, r) => n + r.h, 0), behov = Math.max(...rader.map((r) => r.venstre + r.innhold + r.til));
  // Korte navn får litt ekstra luft, så skiltet fortsatt er bredere enn det er høyt
  const W = hoyde <= 33 / 7 ? Math.max(behov, hoyde * 1.3) : behov, ekstra = s.feste === 'skruer' ? SKRUPLASS : 0;
  const H = (bredde - 2 * ekstra) / W, deler: Veidel[] = [], felt: Veioppsett['felt'] = []; let y = 0;
  for (const r of rader) {
    felt.push({ y: y * H, h: r.h * H });
    const plass = W - r.venstre - r.til, slakk = plass - r.innhold;
    const x0 = r.venstre + (s.type === 'sted' ? slakk / 2 : r.hoyre ? slakk : spiss === 'h' && !r.km ? slakk : 0), mm = (x: number) => ekstra + x * H;
    r.linjer.forEach((l, i) => {
      const cy = y + r.midt[i]; let x = x0 + (s.type === 'sted' ? (r.navn - l.b) / 2 : 0);
      for (const d of l.d) {
        if (d.slag === 'tekst') deler.push({ slag: 'tekst', t: d.l.t, x: mm(x), y: (cy + 0.5) * H, k: H });
        else if (d.slag === 'symbol') deler.push({ slag: 'symbol', id: d.l.sym!, x: mm(x), y: (cy + 0.5 / 7 - BOKS / 2) * H });
        else deler.push({ slag: 'veg', ...d.l.veg!, x: mm(x), y: (cy + 0.5 / 7 - BOKS / 2) * H, b: d.b * H });
        x += d.b + GAP;
      }
      if (l.l.km) deler.push({ slag: 'tekst', t: l.l.km, x: mm(r.hoyre ? x0 + r.innhold - l.km : W - r.til - l.km), y: (cy + 0.5) * H, k: H });
    });
    if (r.pil) deler.push({ slag: 'pil', pil: r.pil, x: mm(r.hoyre ? W - 9.5 / 7 : 9.5 / 7), y: (y + r.h / 2) * H });
    y += r.h;
  }
  const inn = H / 7 + 1.4 + 4.2, spissen = 1.95 * H + 5.5, h = hoyde * H;
  // Skruene står midt i feltet som er nærmest midten, så de aldri treffer en kant
  const sy = felt.map((f) => f.y + f.h / 2).sort((p, q) => Math.abs(p - h / 2) - Math.abs(q - h / 2))[0];
  return { b: bredde, h, H, felt, deler, spiss, skruer: ekstra ? [[spiss === 'v' ? spissen : Math.max(inn, 7), sy], [bredde - (spiss === 'h' ? spissen : Math.max(inn, 7)), sy]] : [] };
}

/** «20 cm» til mm */
export const veibredde = (valg?: string) => { const m = valg?.match(/^(\d{1,2})(?:,(\d))? cm$/), n = m ? +m[1] * 10 + +(m[2] ?? 0) : 0; return n >= VEI_MIN * 10 && n <= VEI_MAKS * 10 ? n : null; };
export const VEI_LITE = 'Teksten blir for liten til å printes. Velg et bredere skilt, eller skriv kortere.', VEI_HOYT = `Skiltet blir høyere enn 19,5 cm. Velg et smalere skilt, eller færre linjer.`;
export function veifeil(s: Veiskilt, mm: number) {
  const o = veioppsett(s, mm), boks = s.linjer.some((l) => l.veg);
  return o.h > VEI_HOYDE ? VEI_HOYT : o.H < (boks ? 6.5 : MIN_H) ? VEI_LITE : s.feste === 'tape' && o.h < 24 ? 'Skiltet er for lavt til tapespor. Velg et annet feste, eller et bredere skilt.' : '';
}
/** Filamentene skiltet trenger. Den første er platen. */
export function veifarger(s: Veiskilt) {
  const f = s.bunn === 'gul' ? ['Gul', 'Svart'] : s.bunn === 'bla' ? ['Hvit', 'Blå'] : s.bunn === 'brun' ? ['Hvit', 'Brun'] : ['Hvit', 'Svart'];
  for (const l of s.linjer) { if (l.sym) f.push(...symbolfarger(l.sym)); if (l.veg) f.push(...(l.veg.k === 'f' ? ['Hvit', 'Svart'] : ['Grønn', 'Hvit'])); }
  return [...new Set(f)];
}
const har = <T extends object>(o: T, v: unknown): v is keyof T => typeof v === 'string' && Object.hasOwn(o, v);
export function lesVeiskilt(r: any): Veiskilt | string {
  if (!r || !har(VEITYPER, r.type) || !har(VEIBUNN, r.bunn) || !har(VEIFESTER, r.feste) || !Array.isArray(r.linjer)) return 'Skiltet har et ugyldig valg.';
  if (r.type === 'sted' && !['bla', 'hvit'].includes(r.bunn)) return 'Stedsnavn er blå eller hvite.';
  if (r.linjer.length > MAKS_VEILINJER) return `Skiltet kan ha ${MAKS_VEILINJER} linjer.`;
  const linjer: Veilinje[] = []; let pil: Pil | undefined;
  for (const l of r.linjer) {
    const t = String(l?.t ?? '').trim().replace(/ +/g, ' '), km = String(l?.km ?? '').trim().replace('.', ','), sym = l?.sym ? String(l.sym) : '', nr = String(l?.veg?.nr ?? '').trim();
    if (l?.pil && !har(PILER, l.pil)) return 'Skiltet har en ugyldig pil.';
    if (l?.pil) pil = l.pil;
    if (t.length > MAKS_VEITEGN) return `En linje kan ha ${MAKS_VEITEGN} tegn.`;
    const ukjent = kanSettes(t); if (ukjent) return `Tegnet «${ukjent}» finnes ikke i skiltskriften.`;
    if (km && !/^\d{1,5}(,\d)?( ?(m|km))?$/.test(km)) return 'Skriv avstanden som et tall, for eksempel 12 eller 0,5.';
    if (sym && !Object.hasOwn(VEISYMBOL, sym)) return 'Skiltet har et ugyldig symbol.';
    if (l?.veg && !har(VEGER, l.veg.k)) return 'Velg type vegnummer.';
    if (l?.veg && !/^\d{1,4}$/.test(nr)) return 'Skriv vegnummeret med opptil fire sifre.';
    if (!t && !sym && !l?.veg) { if (km) return 'Skriv navnet som hører til avstanden.'; continue; }
    linjer.push({ t, ...(r.type === 'tavle' && pil && { pil }), ...(sym && { sym }), ...(km && r.type !== 'sted' && { km }), ...(l?.veg && { veg: { k: l.veg.k, nr } }) }); pil = undefined;
  }
  if (!linjer.length) return 'Skriv teksten til skiltet.';
  if (r.type === 'tavle' && !linjer[0].pil) return 'Velg en pil til den øverste linjen.';
  const s: Veiskilt = { type: r.type, bunn: r.bunn, retning: r.retning === 'v' ? 'v' : 'h', linjer, feste: r.feste };
  return veifarger(s).length > 4 ? 'Skiltet får mer enn fire farger, og det kan ikke printes. Ta bort et symbol eller et vegnummer.' : s;
}
const cm = (mm: number) => String(Math.round(mm) / 10).replace('.', ',');
export const veimaal = (s: Veiskilt, mm: number) => { const o = veioppsett(s, mm); return { b: o.b, h: o.h, navn: `${cm(o.b)} × ${cm(o.h)} cm` }; };
export const beskrivVei = (s: Veiskilt, mm: number) => [
  `${VEITYPER[s.type].toLowerCase()}${s.type === 'vegviser' ? ` mot ${s.retning === 'v' ? 'venstre' : 'høyre'}` : ''}, ${VEIBUNN[s.bunn].toLowerCase()}`,
  s.linjer.map((l) => [l.pil && `(${PILER[l.pil].toLowerCase()})`, l.veg && `[${vegtekst(l.veg)}]`, l.t && `«${l.t}»`, l.sym && `symbol ${VEISYMBOL[l.sym].toLowerCase()}`, l.km].filter(Boolean).join(' ')).join(' / '),
  veimaal(s, mm).navn, VEIFESTER[s.feste].toLowerCase(),
].join(', ');
