// Regler for varer, priser og frakt. Brukes både av nettsiden og av serveren,
// slik at kunden alltid ser samme sum som serveren krever.
import { beskrivUtsnitt, KARTFILAMENT, gyldigKart, kartmaal, lesUtsnitt, plater, type Karttype, type Utsnitt } from './kart';
import { beskrivFare, erBla, fareMaal, FOR_HOYT, FOR_LITE, forHoyt, forLite, lesFare, type Fareskilt } from './fareskilt';
import { beskrivStatus, lesStatus, panelfarger, type Statusskilt } from './status';
import { beskrivBil, bilfarger, bilmaal, lesBilskilt, STOR_BIL, type Bilskilt } from './bilskilt';
import { beskrivVei, lesVeiskilt, veibredde, veifarger, veifeil, veimaal, type Veiskilt } from './veiskilt';
import { beskrivModell, FLERE, lesModell, modellKolli, modellPakke, type Modell } from './modell';
import { beskriv, gyldigMaal, lesMaal, lesUtforming, RING_STOR, ringPasser, skiltmaal, skiltPris, type Farge, type Utforming } from './skilt';

export type Pakke = [number, number, number, number];
export interface Valg { navn: string; ore: number; /** Egen lagerbeholdning for denne utgaven. Mangler når varen har ett felles lager, eller lages på bestilling. */ lager?: number; /** Bildet som vises når kunden velger utgaven, og det som er verdt å vite om den */ bilde?: string; om?: string }
export interface Vare {
  id: string; tittel: string; kort: string; ore: number; bilder: string[];
  /** GIF som vises først på varesiden. Kortet i nettbutikken viser det første bildet. */
  animasjon: string;
  valgNavn: string; valg: Valg[]; leveringstid: string;
  tilpasses: boolean; sporsmal: string; utsolgt: boolean; eksempel: boolean; /** Antall på lager. null når varen lages på bestilling. Kan være under null når noe er bestilt som ikke er laget ennå. */ lager: number | null; skjult: boolean; rekkefolge: number; kategorier: string[];
  /** Brukt vare: finnes i ett eksemplar og selges uten garanti */
  brukt: boolean;
  /** Varen utformes i skiltbyggeren */
  skilt: boolean; farger: Farge[]; /** Overskriften over fargevalget, for eksempel Motiv */ fargeNavn: string;
  /** Bilde på plate. Pakken regnes ut fra størrelsen, og motivet er ikke et filament. */
  bildeplate: boolean; /** For eksempel «Eget design». Vises øverst i faktalisten. */ design: string;
  /** Modellen kunden kan snu på varesiden, for eksempel modeller/gjormeskjerm-fatbike.json */
  modell3d: string;
  /** Størrelsene er diametere i mm. Kunden kan finne sin ved å måle omkretsen. */
  omkrets: boolean;
  /** Varen velges i fareskiltgeneratoren */
  fare: boolean;
  /** Statusskilt der kunden skriver teksten */
  status: boolean;
  /** Stedsnavnskilt og visningsskilt. Kunden velger bredden, og prisen følger arealet. */
  vei: boolean;
  /** Små bilskilt til sykkel og barnevogn */
  bil: boolean;
  /** Varen er en utgave av en annen. Den står ikke i lista, men velges på siden til den andre varen. */
  utgaveAv: string; utgaveNavn: string;
  /** Første dag varen kan bestilles, norsk tid. Tomt når den er åpen. */
  apner: string; /** Det samme for print i flere farger av egne modeller */ apnerFarger: string;
  /** Kunden sender inn sin egen modell. ore er minsteprisen, gram er prisen per gram. */
  modell: boolean; gram: number; tilleggFarger: number;
  /** Kunden velger område i kartvelgeren. utsnitt er størrelsene i km. */
  kart: boolean; utsnitt: number[]; /** Kartet lages som flatt puslespill uten ramme */ puslespill: boolean;
  /** Tillegg i øre: per cm² skilt, eget bilde på skilt, sommerkart */
  cm2: number; tilleggBilde: number; tilleggSommer: number; tilleggBygg: number; tilleggFasong: number; tilleggUnder: number; tilleggTosidig: number; tilleggRelieff: number; /** Egne mål på kart: største side i cm, fast del av prisen, og pris per ekstra plate */ maksMaal: number; start: number; skjot: number; karttype: Karttype;
  /** Mengderabatt: prosent fra og med et antall, stigende */
  rabatt: { fra: number; prosent: number }[];
  /** Filamentene en ferdig vare trenger. Vises bare til oss. */
  filament: string[];
  /** Har en løs ramme i svart og hvitt, som printes for seg */
  ramme: boolean;
  /** Ferdig pakket: lengde, bredde og høyde i cm, og vekt i kg */
  pakke: Pakke;
  /** Det kunden bør vite etter bestilling, og garanti utover loven */
  etter: string; garanti: string; /** Forslag til melding når varen ikke har pris */ foresporsel: string;
}
export type Levering = 'post' | 'henting';
export type Betaling = 'vipps' | 'faktura' | 'henting';
export const FAKTURAFRIST = 14; // dager
export interface Betalingsvalg { id: Betaling; navn: string; om: string; /** Kan ikke velges nå. om forklarer hvorfor. */ av?: boolean }
/** Betalingsmåtene for denne kurven. Nettsiden viser dem, og serveren kontrollerer valget mot samme liste. */
export function betalingsvalg(levering: Levering, varer: Vare[], butikk: Record<string, any>, vipps: boolean): Betalingsvalg[] {
  const ut: Betalingsvalg[] = [];
  if (butikk.betal_faktura) ut.push({ id: 'faktura', navn: 'Faktura på SMS', om: butikk.betal_faktura_tekst || '' });
  if (butikk.betal_henting) {
    const nei = !butikk.betal_henting_tilpasset && varer.some((v) => v.tilpasses) ? 'Kan ikke velges for varene i denne handlekurven.' : levering !== 'henting' ? 'Velg henting over for å betale når du henter.' : '';
    ut.push({ id: 'henting', navn: 'Betal når du henter', om: nei || butikk.betal_henting_tekst || '', ...(nei && { av: true }) });
  }
  const v: Betalingsvalg = vipps ? { id: 'vipps', navn: 'Vipps', om: 'Beløpet reserveres nå, og trekkes når varen er sendt eller hentet.' } : { id: 'vipps', navn: 'Vipps (kommer)', om: 'Du kan betale med Vipps om få dager.', av: true };
  return vipps ? [v, ...ut] : [...ut, v];
}
export interface Bestilt { id: string; valg?: string; farge?: string; antall: number; notat?: string; skilt?: Utforming | Fareskilt | Statusskilt | Veiskilt | Bilskilt; utsnitt?: Utsnitt; modell?: Modell; /** Filen ligger i nettleseren til kunden betaler */ filId?: string; skiltId?: string }
export interface Linje { id: string; tittel: string; valg: string; /** Bildet av varen i fargen kunden valgte */ bilde?: string; antall: number; ore: number; sum: number; /** Mengderabatt i prosent. ore er da prisen etter rabatt. */ rabatt?: number; notat: string; tilpasses: boolean; skiltId?: string; info?: string; /** Til produksjonen, ikke til kunden */ filament?: string[]; ramme?: boolean; /** Hvor mange som måtte lages fordi lageret var tomt */ lages?: number; /** Hvilken lagerbeholdning linjen tas fra */ lagerId?: string }
export interface Utregning { linjer: Linje[]; varesum: number; frakt: number; fraktnavn: string; sum: number; feil: string[] }

const tekst = (v: unknown) => (v == null ? '' : String(v).trim());
/** Kroner til øre. Ugyldige priser blir 0, og varen kan da ikke kjøpes. */
export const tilOre = (kr: unknown) => {
  const n = Number(typeof kr === 'string' ? kr.replace(/\s/g, '').replace(',', '.') : kr);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) : 0;
};

export const BRUKT = 'Brukt fotoutstyr';

export function lagVare(id: string, r: Record<string, any>): Vare {
  const kategorier = (Array.isArray(r.kategorier) ? r.kategorier : [r.kategorier]).map(tekst).filter(Boolean);
  const skilt = r.verktoy === 'skilt', cm2 = tilOre(r.pris_cm2);
  const valg = (Array.isArray(r.valg) ? r.valg : []).filter((v) => v?.navn)
    .map((v) => ({ navn: tekst(v.navn), ore: tilOre(v.pris) || tilOre(r.pris), ...(!r.verktoy && tilLager(v.lager) !== null && { lager: tilLager(v.lager)! }), ...(tekst(v.bilde) && { bilde: tekst(v.bilde).replace(/^\//, '') }), ...(tekst(v.om) && { om: tekst(v.om) }) }))
    .map((v) => { const w = r.verktoy === 'veiskilt' ? veibredde(v.navn) : null; if (w) return { ...v, ore: skiltPris(w, w * 0.16, tilOre(r.pris), cm2) }; /* det laveste prisen kan bli */ const m = lesMaal(v.navn); return skilt && m ? { navn: skiltmaal(m.b, m.h), ore: skiltPris(m.b, m.h, tilOre(r.pris), cm2) } : v; });
  return {
    id, tittel: tekst(r.tittel) || id, kort: tekst(r.kort), ore: tilOre(r.pris),
    bilder: (Array.isArray(r.bilder) ? r.bilder : [r.bilder]).filter(Boolean).map(String),
    animasjon: tekst(r.animasjon),
    valgNavn: tekst(r.valg_navn) || 'Velg', valg, leveringstid: tekst(r.leveringstid),
    tilpasses: !!r.tilpasses, sporsmal: tekst(r.sporsmal), utsolgt: !!r.utsolgt, lager: r.verktoy || valg.some((x) => 'lager' in x) ? null : tilLager(r.lager),
    eksempel: !!r.eksempel, skjult: !!r.skjult, rekkefolge: Number(r.rekkefolge) || 100,
    kategorier, brukt: kategorier.includes(BRUKT),
    cm2, tilleggBilde: tilOre(r.tillegg_bilde), tilleggSommer: tilOre(r.tillegg_sommer), tilleggBygg: tilOre(r.tillegg_bygg), tilleggFasong: tilOre(r.tillegg_fasong), tilleggUnder: tilOre(r.tillegg_underskilt), tilleggTosidig: tilOre(r.tillegg_tosidig), tilleggRelieff: tilOre(r.tillegg_relieff), maksMaal: Number(r.maks_mal) || 0, start: tilOre(r.pris_start), skjot: tilOre(r.pris_skjot), karttype: r.karttype === 'by' ? 'by' : 'terreng', etter: tekst(r.etter_bestilling), foresporsel: tekst(r.foresporsel), garanti: tekst(r.garanti),
    skilt, kart: r.verktoy === 'kart', puslespill: r.verktoy === 'kart' && !!r.puslespill, fare: r.verktoy === 'fareskilt', status: r.verktoy === 'statusskilt', vei: r.verktoy === 'veiskilt', bil: r.verktoy === 'bilskilt', utgaveAv: tekst(r.utgave_av), utgaveNavn: tekst(r.utgave_navn), modell: r.verktoy === 'modell', gram: tilOre(r.pris_gram), tilleggFarger: tilOre(r.tillegg_farger),
    rabatt: (Array.isArray(r.rabatt) ? r.rabatt : []).map((x) => ({ fra: Number(x?.fra), prosent: Number(x?.prosent) })).filter((x) => Number.isInteger(x.fra) && x.fra > 1 && x.prosent > 0 && x.prosent < 100).sort((a, b) => a.fra - b.fra),
    fargeNavn: tekst(r.farge_navn) || 'Farge', bildeplate: !!r.bildeplate, design: tekst(r.design), modell3d: tekst(r.modell3d), omkrets: !!r.omkrets,
    apner: tilDato(r.apner), apnerFarger: tilDato(r.apner_farger),
    filament: (Array.isArray(r.filament) ? r.filament : []).map(tekst).filter(Boolean), ramme: !!r.ramme || (r.verktoy === 'kart' && !r.puslespill),
    pakke: [Number(r.pakke_lengde) || 30, Number(r.pakke_bredde) || 20, Number(r.pakke_hoyde) || 10, Number(r.pakke_vekt) || 1],
    utsnitt: (Array.isArray(r.utsnitt) ? r.utsnitt : []).map(Number).filter((x) => x >= 0.3 && x <= 100),
    farger: (Array.isArray(r.farger) ? r.farger : []).map((f) => ({ navn: tekst(f?.navn), hex: tekst(f?.hex), ...(tekst(f?.bilde) && { bilde: tekst(f.bilde).replace(/^\//, '') }), ...(tekst(f?.mini) && { mini: tekst(f.mini).replace(/^\//, '') }), ...(tekst(f?.motiv) && { motiv: tekst(f.motiv).replace(/^\//, '') }), ...(tekst(f?.om) && { om: tekst(f.om) }) })).filter((f) => f.navn && /^#[0-9a-f]{6}$/i.test(f.hex)),
  };
}

/** Rekkefølgen kategoriene vises i. Samme liste står i .pages.yml. */
export const KATEGORIER = ['3D-kart', 'Bilder til veggen', 'Puslespill', 'Spill', 'Premier og medaljer', 'Skilt', 'Print på bestilling', 'Gadgets', 'Nyttige ting', 'Unyttige ting', BRUKT];

/** Tomt felt og alt som ikke er et helt tall, betyr at varen lages på bestilling */
const tilLager = (x: unknown) => (x == null || x === '' || !Number.isInteger(Number(x)) ? null : Number(x));
const tilDato = (x: unknown) => String(x instanceof Date ? x.toISOString() : x ?? '').match(/^\d{4}-\d{2}-\d{2}/)?.[0] ?? '';
/** Er åpningsdatoen fortsatt fram i tid? Regnes i norsk tid, så varene åpner ved midnatt. */
export const venter = (dag: string, na = new Date()) => !!dag && na.toLocaleDateString('sv-SE', { timeZone: 'Europe/Oslo' }) < dag;
export const apningsdag = (dag: string) => new Date(`${dag}T12:00:00Z`).toLocaleDateString('nb-NO', { day: 'numeric', month: 'long' });
export const kanKjopes = (v: Vare) => !v.skjult && !v.utsolgt && (v.valg.length ? v.valg.every((x) => x.ore >= 100) : v.ore >= 100);
export const fraPris = (v: Vare) => (v.valg.length ? Math.min(...v.valg.map((x) => x.ore)) : v.ore);
export const maksAntall = (v: Vare) => (v.brukt || v.modell ? 1 : 20);

/** Mengderabatten for et antall, i prosent */
export const rabattFor = (v: Vare, antall: number) => v.rabatt.filter((x) => antall >= x.fra).pop()?.prosent ?? 0;
/** Stykkprisen etter mengderabatt, rundet ned til hele kroner */
export const stykkpris = (v: Vare, ore: number, antall: number) => { const p = rabattFor(v, antall); return p ? Math.floor((ore * (100 - p)) / 10_000) * 100 : ore; };

/** Det kunden har laget i skiltbyggeren eller kartvelgeren, kontrollert. Gir en feilmelding hvis noe ikke stemmer. */
export function lesEget(v: Vare, b: { valg?: string; skilt?: unknown; utsnitt?: unknown; modell?: unknown }): { data: Utforming | Utsnitt | Fareskilt | Statusskilt | Veiskilt | Bilskilt | Modell; notat: string } | string {
  if (v.fare) { const mm = fareMaal(b.valg), f = mm ? lesFare(b.skilt) : `Velg størrelse for ${v.tittel}.`; return typeof f === 'string' ? f : forHoyt(mm!, f) ? FOR_HOYT : forLite(mm!, f) ? FOR_LITE : mm! >= 80 && f.feste === 'ring' ? RING_STOR : { data: f, notat: beskrivFare(f) }; }
  if (v.status) { const s = lesStatus(b.skilt, v.farger); return typeof s === 'string' ? s : { data: s, notat: beskrivStatus(s) }; }
  if (v.vei) { const mm = veibredde(b.valg), s = mm ? lesVeiskilt(b.skilt) : `Velg bredde for ${v.tittel}.`; return typeof s === 'string' ? s : veifeil(s, mm!) || { data: s, notat: beskrivVei(s, mm!) }; }
  if (v.bil) { const s = bilmaal(b.valg) ? lesBilskilt(b.skilt) : `Velg størrelse for ${v.tittel}.`; return typeof s === 'string' ? s : { data: s, notat: `${beskrivBil(s)}${bilmaal(b.valg)!.b === STOR_BIL ? ', sendes i to deler med kile' : ''}` }; }
  if (v.modell) { const m = lesModell(b.modell, v.farger); return typeof m === 'string' ? m : { data: m, notat: beskrivModell(m) }; }
  if (!lesMaal(b.valg ?? '')) return `Velg størrelse for ${v.tittel}.`;
  if (v.kart) { const u = lesUtsnitt(b.utsnitt, v.utsnitt, v.karttype, lesMaal(b.valg ?? ''), v.puslespill); return typeof u === 'string' ? u : { data: u, notat: beskrivUtsnitt(u) }; }
  const s = lesUtforming(b.skilt, v.farger);
  if (typeof s !== 'string' && s.feste === 'ring' && !ringPasser(lesMaal(b.valg ?? '')!)) return RING_STOR;
  return typeof s === 'string' ? s : { data: s, notat: beskriv(s) };
}
/** Filamentene i det kunden har laget */
function egneFilament(v: Vare, d: unknown): string[] {
  if (v.modell) { const m = d as Modell; return m.farge === FLERE ? [] : [m.farge]; }
  if (v.kart) return KARTFILAMENT[(d as Utsnitt).stil];
  if (v.status) return ['Grå', ...panelfarger(d as Statusskilt).filter((x) => x !== 'Grå')];
  if (v.vei) return veifarger(d as Veiskilt);
  if (v.bil) { const s = d as Bilskilt; return bilfarger(s).map((f) => `${f} PETG`); }
  if (v.fare) { const f = d as Fareskilt; return erBla(f.motiv) ? ['Rød', 'Blå', ...(f.under ? ['Hvit', 'Svart'] : [])] : ['Rød', f.bunn === 'gul' ? 'Gul' : 'Hvit', 'Svart']; }
  const u = d as Utforming; return [u.bunn, u.farge, ...(u.symbol.startsWith('kunst-') ? [u.aksent] : [])];
}
/** Fast oppsett. X1C har fire plasser i AMS-en og tar skilt og rammer. P3C har fem verktøy og tar kart og alt med blått eller grått. */
export const X1C = ['Svart', 'Hvit', 'Rød', 'Gul'], P3C = ['Svart', 'Hvit', 'Rød', 'Blå', 'Grå'], RAMME = ['Svart', 'Hvit'];
const paa = (f: string[]): string => {
  if (f.some((x) => x.endsWith(' PETG'))) return `PETG: ${f.map((x) => x.replace(' PETG', '')).join(', ').toLowerCase()}`;
  const x1c = f.every((x) => X1C.includes(x)), bytt = x1c ? [] : f.filter((x) => !P3C.includes(x));
  return `${x1c ? 'X1C' : 'P3C'}: ${f.join(', ').toLowerCase()}${bytt.length ? ` (sett inn ${bytt.join(' og ').toLowerCase()})` : ''}`;
};
export const produksjon = (l: Pick<Linje, 'filament' | 'ramme'>) => (l.filament?.length ? `${paa(l.filament)}${l.ramme ? `. Ramme på ${paa(RAMME)}` : ''}` : '');
/** Fast del, pris per kvadratcentimeter og tillegg for hver ekstra plate, rundet av til nærmeste pris som ender på 90 */
export const kartPris = (v: Vare, m: { b: number; h: number }) => Math.max(v.ore, Math.round((v.start + m.b * m.h * v.cm2 + (plater(m) - 1) * v.skjot) / 10_000) * 10_000 - 1000);
/** Utgaven kunden har valgt. Skilt og kart kan ha egne mål innenfor grensene. */
export function finnValg(v: Vare, navn?: string): Valg | undefined {
  const fast = v.valg.find((x) => x.navn === navn);
  const m = lesMaal(navn ?? '');
  if (v.status && !navn) return { navn: '', ore: v.ore };
  if (!fast && v.kart && v.maksMaal && v.cm2 && gyldigKart(m, v.maksMaal)) { const n = kartmaal(m!.b, m!.h); return v.valg.find((x) => x.navn === n) ?? { navn: n, ore: kartPris(v, m!) }; }
  if (fast || !v.skilt) return fast;
  return m && gyldigMaal(m) ? { navn: skiltmaal(m.b, m.h), ore: skiltPris(m.b, m.h, v.ore, v.cm2) } : undefined;
}
/** Det prisen består av, linje for linje */
export function prisdeler(v: Vare, b: { valg?: string; skilt?: object; utsnitt?: { stil?: string; bygg?: boolean; fasong?: string; relieff?: boolean }; modell?: Modell }): [string, number][] {
  if (v.modell) {
    const m = b.modell; if (!m) return [];
    const ut: [string, number][] = [['Oppstart og kontroll av modellen', v.start], [`Print, ${m.eks} stk. på ca. ${m.gram} g`, Math.round((m.gram * m.eks * v.gram) / 100) * 100]];
    if (m.farge === FLERE && v.tilleggFarger) ut.push(['Flere farger', v.tilleggFarger]);
    const sum = ut.reduce((s, [, o]) => s + o, 0);
    if (sum < v.ore) ut.push([`Opp til minstepris på ${kr(v.ore)}`, v.ore - sum]);
    return ut;
  }
  if (v.vei) { const mm = veibredde(b.valg), s = mm ? lesVeiskilt(b.skilt) : ''; if (typeof s === 'string') return [[v.tittel, v.ore]]; const m = veimaal(s, mm!); return [[`${v.tittel}, ${m.navn}`, skiltPris(m.b, m.h, v.ore, v.cm2)]]; }
  const u = finnValg(v, b.valg), m = v.kart && u ? lesMaal(u.navn) : null, n = m ? plater(m) : 1, skjot = (n - 1) * v.skjot, per = n > 1 ? `, ${n} plater` : '';
  const ut: [string, number][] = [[`${v.tittel}${u?.navn ? `, ${u.navn}` : ''}`, (u?.ore ?? v.ore) - skjot]];
  if (skjot) ut.push([`Sammensetting av ${n} plater`, skjot]);
  if (v.kart && b.utsnitt?.fasong && b.utsnitt.fasong !== 'firkant' && v.tilleggFasong) ut.push([b.utsnitt.fasong === 'rund' ? 'Rundt kart og ramme' : 'Sekskantet kart og ramme', v.tilleggFasong]);
  if (v.skilt && (b.skilt as { symbol?: string } | undefined)?.symbol === 'eget' && v.tilleggBilde) ut.push(['Tilpassing av eget bilde', v.tilleggBilde]);
  if (v.fare && (b.skilt as Fareskilt | undefined)?.under && v.tilleggUnder) ut.push(['Underskilt med egen tekst', v.tilleggUnder]);
  if ((v.fare || v.skilt) && (b.skilt as { tosidig?: boolean } | undefined)?.tosidig && v.tilleggTosidig) ut.push(['Tosidig print', v.tilleggTosidig]);
  if (v.puslespill && b.utsnitt?.relieff && v.tilleggRelieff) ut.push(['Terreng i 3D', v.tilleggRelieff]);
  if (v.kart && b.utsnitt?.stil === 'sommer' && v.tilleggSommer) ut.push([`Sommerkart i fem farger${per}`, v.tilleggSommer * n]);
  if (v.kart && b.utsnitt?.stil === 'farger' && v.tilleggSommer) ut.push([`Kart i fem farger${per}`, v.tilleggSommer * n]);
  if (v.karttype === 'by' && b.utsnitt?.bygg && v.tilleggBygg) ut.push([`Bygninger i 3D${per}`, v.tilleggBygg * n]);
  return ut;
}
/** Varen ferdig pakket. Kart og skilt regnes ut fra størrelsen, med plass til ramme og innpakning. */
export function pakkeFor(v: Vare, valg?: string, modell?: Modell, skilt?: unknown): Pakke {
  if (v.vei) { const mm = veibredde(valg) ?? 200, s = skilt ? lesVeiskilt(skilt) : ''; const m = typeof s === 'string' ? { b: mm, h: mm / 2 } : veimaal(s, mm); return [m.b / 10 + 2, m.h / 10 + 2, 2, 0.05 + (m.b * m.h) / 100 * 0.0006]; }
  if (v.bil) { const m = bilmaal(valg) ?? { b: 160, h: 34 }, stor = m.b === STOR_BIL; /* det store ligger i to deler oppå hverandre */ return [m.b / (stor ? 20 : 10) + 2, m.h / 10 + 2, stor ? 3 : 2, stor ? 0.5 : 0.08]; }
  if (v.modell) return modell ? modellPakke(modell) : v.pakke;
  const s = v.fare ? fareMaal(valg ?? v.valg[0]?.navn) : null;
  if (s) return [s / 10 + 3, s / 10 + 3, 3, 0.05 + s * s * 0.000004];
  const plate = v.bildeplate && (valg ?? v.valg[0]?.navn ?? '').match(/^(\d+) x (\d+) cm/);
  if (plate) { const b = +plate[1], h = +plate[2]; return [b + 5, h + 5, 3, 0.3 + b * h * 0.0004 + (/veggfeste/.test(valg ?? '') ? 0.2 : 0)]; }
  const m = egen(v) && !v.status ? lesMaal(valg ?? v.valg[0]?.navn ?? '') : null;
  if (!m) return v.pakke;
  // Kart opp til 24 cm pakkes så de går i Norgespakke liten, som er 25 cm bred
  const side = (x: number) => (x <= 24 ? Math.min(x + 5, 25) : x + 5);
  if (v.puslespill) return [side(m.b), side(m.h), 5, 0.15 + m.b * m.h * 0.0011];
  return v.kart ? [side(m.b), side(m.h), 5, 0.2 + m.b * m.h * 0.0013] : [m.b / 10 + 3, m.h / 10 + 3, 2, 0.05 + (m.b * m.h) / 100 * 0.0006];
}
/** Postens grenser for Norgespakke: lengde, bredde og høyde i cm, og kg */
const LITEN: Pakke = [35, 25, 12, 5], STOR: Pakke = [120, 60, 60, 35];
/** Høyden når varene legges lagvis i en eske. Uendelig hvis en vare ikke får plass. */
const stabel = (varer: { p: Pakke; antall: number }[], [L, B]: Pakke) => varer.reduce((h, { p, antall }) => {
  const [l, b, t] = p.slice(0, 3).sort((x, y) => y - x), lag = Math.max(Math.floor(L / l) * Math.floor(B / b), Math.floor(L / b) * Math.floor(B / l));
  return h + (lag ? Math.ceil(antall / lag) * t : Infinity);
}, 0);
/** Porto etter Postens satser for Norgespakke. Liten går til postkassen, stor til hentested. */
export function porto(varer: { p: Pakke; antall: number }[], verdi: number, butikk: Record<string, any>): { ore: number; navn: string } {
  const kg = 0.2 + varer.reduce((s, x) => s + x.p[3] * x.antall, 0), esker = tilOre(butikk.frakt_emballasje), maks = tilOre(butikk.frakt_liten_verdi);
  if (kg <= LITEN[3] && stabel(varer, LITEN) <= LITEN[2] && (!maks || verdi <= maks)) return { ore: tilOre(butikk.frakt_liten) + esker, navn: 'Norgespakke liten' };
  const h = stabel(varer, STOR), n = Math.max(1, Math.ceil(kg / STOR[3]), Number.isFinite(h) ? Math.ceil(h / STOR[2]) : 1), hver = kg / n;
  return { ore: n * (tilOre(hver <= 10 ? butikk.frakt_stor_10 : hver <= 25 ? butikk.frakt_stor_25 : butikk.frakt_stor_35) + esker), navn: n > 1 ? `${n} Norgespakker store` : 'Norgespakke stor' };
}
/** Porto for én vare alene */
export const portoFor = (v: Vare, butikk: Record<string, any>, valg?: string, ore = finnValg(v, valg)?.ore ?? fraPris(v), modell?: Modell) => porto([{ p: pakkeFor(v, valg, modell), antall: modell ? modellKolli(modell) : 1 }], ore, butikk);
/** Navnet på lagerbeholdningen til en utgave. Har utgavene hvert sitt lager, står størrelsen i navnet: bymarka-i-ramme.16-16-cm */
export const lagerId = (v: Vare, valg?: string) => (v.valg.some((x) => x.navn === valg && x.lager !== undefined) ? `${v.id}.${delnavn(valg!)}` : v.lager !== null ? v.id : '');
const delnavn = (s: string) => s.toLowerCase().replace(/æ/g, 'ae').replace(/ø/g, 'o').replace(/å/g, 'a').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
/** Filene som trengs for å printe en vare. Eieren laster dem opp på ordresiden, og de legges ved når noen bestiller. Nettsiden viser dem aldri. */
export const printfiler = (v: Vare): { id: string; tittel: string }[] => (v.brukt || v.bildeplate || !kanKjopes(v) ? [] : v.status ? [{ id: `${v.id}.skra`, tittel: `${v.tittel}, grå deler, skrå` }, { id: `${v.id}.flat`, tittel: `${v.tittel}, grå deler, flat` }] : egen(v) ? [] : v.valg.length ? v.valg.map((x) => ({ id: `${v.id}.${delnavn(x.navn)}`, tittel: `${v.tittel}, ${x.navn}` })) : [{ id: v.id, tittel: v.tittel }]);
/** Filen til den utgaven kunden valgte. valg kan ha farge bak seg: «31,8 mm, grå» */
export const printfil = (v: Vare, valg = '') => { const l = printfiler(v); return v.valg.length ? v.valg.map((x, i) => [x, l[i]] as const).find(([x, f]) => f && (valg === x.navn || valg.startsWith(`${x.navn}, `)))?.[1].id : l[0]?.id; };
/** Alle lagerbeholdningene til en vare */
export const beholdninger = (v: Vare) => (v.lager !== null ? [{ id: v.id, tittel: v.tittel, antall: v.lager }] : v.valg.filter((x) => x.lager !== undefined).map((x) => ({ id: lagerId(v, x.navn), tittel: `${v.tittel}, ${x.navn}`, antall: x.lager! })));
/** Varer som lages i et verktøy på siden */
export const egen = (v: Vare) => v.skilt || v.kart || v.fare || v.status || v.vei || v.bil || v.modell;

export function regnUt(bestilt: Bestilt[], levering: Levering, varer: Vare[], butikk: Record<string, any>): Utregning {
  const feil: string[] = [];
  const linjer: Linje[] = [], pakker: { p: Pakke; antall: number }[] = [];
  for (const b of bestilt) {
    const v = varer.find((x) => x.id === b?.id);
    if (v && venter(v.apner)) { feil.push(`${v.tittel} kan bestilles fra ${apningsdag(v.apner)}.`); continue; }
    if (!v || !kanKjopes(v)) { feil.push(`${v?.tittel ?? 'En vare'} kan ikke kjøpes nå.`); continue; }
    const valgt = finnValg(v, b.valg);
    if (v.valg.length && !valgt) { feil.push(`Velg ${v.valgNavn.toLowerCase()} for ${v.tittel}.`); continue; }
    if (!Number.isInteger(b.antall) || b.antall < 1 || b.antall > maksAntall(v)) { feil.push(v.brukt ? `${v.tittel} finnes bare i ett eksemplar.` : `Antallet av ${v.tittel} må være mellom 1 og ${maksAntall(v)}.`); continue; }
    if (v.brukt && linjer.some((l) => l.id === v.id)) { feil.push(`${v.tittel} finnes bare i ett eksemplar.`); continue; }
    let notat = tekst(b.notat).slice(0, 500), filament = v.filament, modell: Modell | undefined;
    if (egen(v)) {
      const e = lesEget(v, b);
      if (typeof e === 'string') { feil.push(e); continue; }
      notat = e.notat; filament = [...new Set(egneFilament(v, e.data))]; if (v.modell) modell = e.data as Modell;
      if (modell?.farge === FLERE && venter(v.apnerFarger)) { feil.push(`Print i flere farger kan bestilles fra ${apningsdag(v.apnerFarger)}.`); continue; }
    }
    // Ferdige varer i flere farger. Skilt og kart har sine egne fargevalg.
    const farge = egen(v) ? undefined : v.farger.find((f) => f.navn === b.farge);
    if (!egen(v) && v.farger.length && !farge) { feil.push(`Velg ${v.fargeNavn.toLowerCase()} for ${v.tittel}.`); continue; }
    if (farge && !v.bildeplate) filament = [farge.navn];
    if (v.sporsmal && !notat) { feil.push(`Svar på «${v.sporsmal}» for ${v.tittel}.`); continue; }
    const ore = stykkpris(v, prisdeler(v, modell ? { modell } : b).reduce((s, [, o]) => s + o, 0), b.antall), rabatt = rabattFor(v, b.antall);
    pakker.push({ p: pakkeFor(v, valgt?.navn, modell, b.skilt), antall: modell ? modellKolli(modell) : b.antall });
    linjer.push({ id: v.id, tittel: v.tittel, valg: [valgt?.navn, v.bildeplate ? farge?.navn : farge?.navn.toLowerCase()].filter(Boolean).join(', '), antall: b.antall, ...(!v.brukt && lagerId(v, valgt?.navn) && { lagerId: lagerId(v, valgt?.navn) }), ore, ...(farge?.bilde && { bilde: farge.bilde }), sum: ore * b.antall, ...(rabatt && { rabatt }), notat: v.sporsmal || egen(v) ? notat : '', tilpasses: v.tilpasses, ...(filament.length && { filament, ...(v.ramme && { ramme: true }) }), ...(egen(v) && b.skiltId && { skiltId: b.skiltId }), ...((v.etter || v.garanti) && { info: [v.etter, v.garanti].filter(Boolean).join(' ') }) });
  }
  const varesum = linjer.reduce((s, l) => s + l.sum, 0);
  const gratisFra = tilOre(butikk.gratis_frakt_fra);
  const post = levering === 'post' && linjer.length ? porto(pakker, varesum, butikk) : null;
  const frakt = !post || (gratisFra && varesum >= gratisFra) ? 0 : post.ore;
  return { linjer, varesum, frakt, fraktnavn: post?.navn ?? '', sum: varesum + frakt, feil };
}

export const kr = (ore: number) => {
  const [hele, deler] = (ore / 100).toFixed(2).split('.');
  return `${hele.replace(/\B(?=(\d{3})+$)/g, '\u00a0')}${deler === '00' ? '' : ',' + deler}\u00a0kr`;
};

/** Kapitlene i salgsvilkårene. Vipps krever parter, betaling, levering, angrerett, retur, reklamasjon og konfliktløsning. */
export const kapitler = [
  ['avtalen', 'Avtalen'],
  ['betaling', 'Pris og betaling'],
  ['levering', 'Levering'],
  ['angrerett', 'Angrerett'],
  ['retur', 'Retur'],
  ['reklamasjon', 'Reklamasjon'],
  ['konflikt', 'Konfliktløsning'],
  ['personvern', 'Personvern'],
  ['angreskjema', 'Angreskjema'],
] as const;
export const selgerLinjer = (b: Record<string, any>) => [
  b.selger, `Organisasjonsnummer: ${b.orgnr}`, b.adresse && `Adresse: ${String(b.adresse).trim().replace(/\n+/g, ', ')}`,
  b.telefon && `Telefon: ${b.telefon}`, b.epost && `E-post: ${b.epost}`,
].filter(Boolean) as string[];
