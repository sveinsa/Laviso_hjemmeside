// Regler for varer, priser og frakt. Brukes både av nettsiden og av serveren,
// slik at kunden alltid ser samme sum som serveren krever.
import { beskrivUtsnitt, lesUtsnitt, type Utsnitt } from './kart';
import { beskriv, lesMaal, lesUtforming, type Farge, type Utforming } from './skilt';

export interface Valg { navn: string; ore: number }
export interface Vare {
  id: string; tittel: string; kort: string; ore: number; bilder: string[];
  valgNavn: string; valg: Valg[]; leveringstid: string;
  tilpasses: boolean; sporsmal: string; utsolgt: boolean; eksempel: boolean; skjult: boolean; rekkefolge: number; kategorier: string[];
  /** Brukt vare: finnes i ett eksemplar og selges uten garanti */
  brukt: boolean;
  /** Varen utformes i skiltbyggeren */
  skilt: boolean; farger: Farge[];
  /** Kunden velger område i kartvelgeren. utsnitt er størrelsene i km. */
  kart: boolean; utsnitt: number[];
}
export type Levering = 'post' | 'henting';
export interface Bestilt { id: string; valg?: string; antall: number; notat?: string; skilt?: Utforming; utsnitt?: Utsnitt; skiltId?: string }
export interface Linje { id: string; tittel: string; valg: string; antall: number; ore: number; sum: number; notat: string; tilpasses: boolean; skiltId?: string }
export interface Utregning { linjer: Linje[]; varesum: number; frakt: number; sum: number; feil: string[] }

const tekst = (v: unknown) => (v == null ? '' : String(v).trim());
/** Kroner til øre. Ugyldige priser blir 0, og varen kan da ikke kjøpes. */
export const tilOre = (kr: unknown) => {
  const n = Number(typeof kr === 'string' ? kr.replace(/\s/g, '').replace(',', '.') : kr);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) : 0;
};

export const BRUKT = 'Brukt fotoutstyr';

export function lagVare(id: string, r: Record<string, any>): Vare {
  const kategorier = (Array.isArray(r.kategorier) ? r.kategorier : [r.kategorier]).map(tekst).filter(Boolean);
  const valg = (Array.isArray(r.valg) ? r.valg : []).filter((v) => v?.navn)
    .map((v) => ({ navn: tekst(v.navn), ore: tilOre(v.pris) || tilOre(r.pris) }));
  return {
    id, tittel: tekst(r.tittel) || id, kort: tekst(r.kort), ore: tilOre(r.pris),
    bilder: (Array.isArray(r.bilder) ? r.bilder : [r.bilder]).filter(Boolean).map(String),
    valgNavn: tekst(r.valg_navn) || 'Velg', valg, leveringstid: tekst(r.leveringstid),
    tilpasses: !!r.tilpasses, sporsmal: tekst(r.sporsmal), utsolgt: !!r.utsolgt,
    eksempel: !!r.eksempel, skjult: !!r.skjult, rekkefolge: Number(r.rekkefolge) || 100,
    kategorier, brukt: kategorier.includes(BRUKT),
    skilt: r.verktoy === 'skilt', kart: r.verktoy === 'kart',
    utsnitt: (Array.isArray(r.utsnitt) ? r.utsnitt : []).map(Number).filter((x) => x >= 1 && x <= 100),
    farger: (Array.isArray(r.farger) ? r.farger : []).map((f) => ({ navn: tekst(f?.navn), hex: tekst(f?.hex) })).filter((f) => f.navn && /^#[0-9a-f]{6}$/i.test(f.hex)),
  };
}

/** Rekkefølgen kategoriene vises i. Samme liste står i .pages.yml. */
export const KATEGORIER = ['3D-kart', 'Puslespill', 'Spill', 'Premier og medaljer', 'Skilt', 'Gadgets', 'Nyttige ting', 'Unyttige ting', BRUKT];

export const kanKjopes = (v: Vare) => !v.skjult && !v.utsolgt && (v.valg.length ? v.valg.every((x) => x.ore >= 100) : v.ore >= 100);
export const fraPris = (v: Vare) => (v.valg.length ? Math.min(...v.valg.map((x) => x.ore)) : v.ore);
export const maksAntall = (v: Vare) => (v.brukt ? 1 : 20);

/** Det kunden har laget i skiltbyggeren eller kartvelgeren, kontrollert. Gir en feilmelding hvis noe ikke stemmer. */
export function lesEget(v: Vare, b: { valg?: string; skilt?: unknown; utsnitt?: unknown }): { data: Utforming | Utsnitt; notat: string } | string {
  if (!lesMaal(b.valg ?? '')) return `Velg størrelse for ${v.tittel}.`;
  if (v.kart) { const u = lesUtsnitt(b.utsnitt, v.utsnitt); return typeof u === 'string' ? u : { data: u, notat: beskrivUtsnitt(u) }; }
  const s = lesUtforming(b.skilt, v.farger);
  return typeof s === 'string' ? s : { data: s, notat: beskriv(s) };
}
/** Varer som lages i et verktøy på siden */
export const egen = (v: Vare) => v.skilt || v.kart;

export function regnUt(bestilt: Bestilt[], levering: Levering, varer: Vare[], butikk: Record<string, any>): Utregning {
  const feil: string[] = [];
  const linjer: Linje[] = [];
  for (const b of bestilt) {
    const v = varer.find((x) => x.id === b?.id);
    if (!v || !kanKjopes(v)) { feil.push(`${v?.tittel ?? 'En vare'} kan ikke kjøpes nå.`); continue; }
    const valgt = v.valg.find((x) => x.navn === b.valg);
    if (v.valg.length && !valgt) { feil.push(`Velg ${v.valgNavn.toLowerCase()} for ${v.tittel}.`); continue; }
    if (!Number.isInteger(b.antall) || b.antall < 1 || b.antall > maksAntall(v)) { feil.push(v.brukt ? `${v.tittel} finnes bare i ett eksemplar.` : `Antallet av ${v.tittel} må være mellom 1 og ${maksAntall(v)}.`); continue; }
    if (v.brukt && linjer.some((l) => l.id === v.id)) { feil.push(`${v.tittel} finnes bare i ett eksemplar.`); continue; }
    let notat = tekst(b.notat).slice(0, 500);
    if (egen(v)) {
      const e = lesEget(v, b);
      if (typeof e === 'string') { feil.push(e); continue; }
      notat = e.notat;
    }
    if (v.sporsmal && !notat) { feil.push(`Svar på «${v.sporsmal}» for ${v.tittel}.`); continue; }
    const ore = valgt?.ore ?? v.ore;
    linjer.push({ id: v.id, tittel: v.tittel, valg: valgt?.navn ?? '', antall: b.antall, ore, sum: ore * b.antall, notat: v.sporsmal || egen(v) ? notat : '', tilpasses: v.tilpasses, ...(egen(v) && b.skiltId && { skiltId: b.skiltId }) });
  }
  const varesum = linjer.reduce((s, l) => s + l.sum, 0);
  const gratisFra = tilOre(butikk.gratis_frakt_fra);
  const frakt = levering !== 'post' || !linjer.length || (gratisFra && varesum >= gratisFra) ? 0 : tilOre(butikk.fraktpris);
  return { linjer, varesum, frakt, sum: varesum + frakt, feil };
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
