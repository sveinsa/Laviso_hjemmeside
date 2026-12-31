// Kundens egen modell: valgene, vekten og målene. Nettsiden regner dem ut fra filen, og serveren kontrollerer dem.
export type Rett = 'egen' | 'lisens' | 'avtale';
export interface Modell {
  kilde: 'fil' | 'lenke'; /** Filnavnet */ navn: string; /** Siden modellen er hentet fra */ lenke: string;
  /** Beregnet vekt per eksemplar i gram */ gram: number; /** Mål i cm etter skalering, største først */ maal: number[];
  skala: number; /** Løse deler i filen */ stk: number; farge: string; eks: number; rett: Rett; godtatt: boolean;
  /** Filen sendes i biter. zip: pakket av oss */ biter: number; zip: boolean;
}
export const FLERE = 'Flere farger';
export const MAKS_CM = 25, MAKS_GRAM = 2000, MAKS_TOTALT = 5000, MAKS_EKS = 50, MAKS_BITER = 8, BIT = 1_400_000;
export const RETTER: Record<Rett, string> = { egen: 'Jeg har laget den selv', lisens: 'Andre, og lisensen tillater salg av print', avtale: 'Andre, og jeg har fått lov av designeren' };
const tall = (n: unknown, min: number, maks: number): n is number => typeof n === 'number' && Number.isFinite(n) && n >= min && n <= maks;
export const FOR_STOR = `Modellen er for stor. Hver side kan være opptil ${MAKS_CM} cm. Gjør den mindre, eller be om pris.`;
/** Vanlig nettadresse uten brukernavn. Brukes både i skjemaet og på serveren. */
export function lesLenke(s: unknown): string {
  try { const u = new URL(String(s ?? '').trim()); return u.protocol === 'https:' && !u.username && !u.password && u.hostname.includes('.') && u.href.length <= 300 ? u.href : ''; } catch { return ''; }
}
/** Kontrollerer valgene. Gir en feilmelding hvis noe ikke stemmer. */
export function lesModell(r: any, farger: { navn: string }[]): Modell | string {
  if (!r || typeof r !== 'object' || !['fil', 'lenke'].includes(r.kilde)) return 'Last opp en modell eller lim inn en lenke.';
  const fil = r.kilde === 'fil', navn = String(r.navn ?? '').replace(/[^\p{L}\p{N} ._()-]/gu, '').trim().slice(-80), lenke = lesLenke(r.lenke);
  if (fil && !/\.(stl|3mf|obj)$/i.test(navn)) return 'Filen må være STL, 3MF eller OBJ.';
  if (r.lenke && !lenke) return 'Lim inn hele adressen til modellen. Den må starte med https://';
  if (!fil && !lenke) return 'Lim inn lenken til modellen.';
  if (!tall(r.gram, 0.1, 1e6)) return fil ? 'Vekten kunne ikke beregnes.' : 'Skriv vekten i gram.';
  if (!Array.isArray(r.maal) || r.maal.length !== 3 || !r.maal.every((x: unknown) => tall(x, 0.01, 1e4))) return 'Skriv det største målet i cm.';
  const maal = [...r.maal].sort((a: number, b: number) => b - a).map((x: number) => Math.round(x * 10) / 10);
  if (maal[0] > MAKS_CM) return FOR_STOR;
  if (maal[0] < 0.5) return 'Modellen er under 5 mm. Sjekk om filen er i en annen måleenhet, og øk størrelsen.';
  if (r.gram > MAKS_GRAM) return `Modellen veier over ${MAKS_GRAM / 1000} kg. Be om pris i stedet.`;
  if (!Number.isInteger(r.eks) || r.eks < 1 || r.eks > MAKS_EKS) return `Antallet må være mellom 1 og ${MAKS_EKS}.`;
  if (r.gram * r.eks > MAKS_TOTALT) return `Bestillingen veier over ${MAKS_TOTALT / 1000} kg. Be om pris i stedet.`;
  if (r.farge !== FLERE && !farger.some((f) => f.navn === r.farge)) return 'Velg farge.';
  if (r.farge === FLERE && fil && !/\.3mf$/i.test(navn)) return 'Flere farger krever en 3MF-fil der fargene er lagt inn.';
  if (!Object.hasOwn(RETTER, r.rett)) return 'Velg hvem som har laget modellen.';
  if (r.rett === 'lisens' && !lenke) return 'Lim inn lenken til modellen, så lisensen kan sjekkes.';
  if (r.godtatt !== true) return 'Bekreft at du har rett til å få modellen printet.';
  if (fil && (!Number.isInteger(r.biter) || r.biter < 0 || r.biter > MAKS_BITER)) return 'Filen er for stor.';
  return { kilde: r.kilde, navn: fil ? navn : '', lenke, gram: Math.max(1, Math.round(r.gram)), maal, skala: tall(r.skala, 1, 10_000) ? Math.round(r.skala) : 100, stk: Number.isInteger(r.stk) && r.stk > 0 ? Math.min(r.stk, 99) : 1, farge: r.farge, eks: r.eks, rett: r.rett, godtatt: true, biter: fil ? r.biter : 0, zip: !!r.zip };
}
const cm = (n: number) => String(n).replace('.', ',');
export const beskrivModell = (m: Modell) => [
  m.kilde === 'fil' && m.navn, m.lenke, `${m.eks} stk.`, m.farge.toLowerCase(), m.kilde === 'fil' ? `${m.maal.map(cm).join(' × ')} cm` : `største mål ${cm(m.maal[0])} cm`,
  m.skala !== 100 && `skala ${m.skala} %`, `ca. ${m.gram} g per stk.`, m.rett === 'egen' ? 'egen modell' : m.rett === 'lisens' ? 'lisensen tillater salg av print' : 'avtale med designeren',
].filter(Boolean).join(', ');
/** Ferdig pakket: mål i cm og vekt i kg */
export function modellPakke(m: Modell): [number, number, number, number] {
  const [l, b, h] = m.maal, n = m.eks * Math.ceil(m.stk / 2);
  return [l + 2, b + 2, h + 1.5, 0.05 + (m.gram * m.eks * 1.1) / 1000 / n];
}
export const modellKolli = (m: Modell) => m.eks * Math.ceil(m.stk / 2);
/** Vekt i gram av en PLA-print: to vegger og tett topp og bunn, 15 % fyll, og 10 % til støtte og avfall */
export function vekt(volum: number, flate: number) { const skall = Math.min(volum, flate * 0.09); return 1.24 * 1.1 * (skall + 0.15 * (volum - skall)); }
