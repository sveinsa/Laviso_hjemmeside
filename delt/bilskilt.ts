// Regler for små bilskilt til sykkel, barnevogn og lekebil. Brukes av byggeren og av serveren.
import { kanSettes } from './veiskilt';

export const BILBUNN = { Hvit: 'Personbil', Grønn: 'Varebil', Rød: 'Prøveskilt', Svart: 'Svart', Blå: 'Blå', Gul: 'Gul', Rosa: 'Rosa' } as const;
export type Bilbunn = keyof typeof BILBUNN;
export const BILFELT = { flagg: 'Flagg og N', n: 'Bare N', uten: 'Uten felt' } as const;
export const BILFESTER = { strips: 'Hull til strips', skruer: 'Skruehull', tape: 'Spor til tape' } as const;
export const MATERIALER = { PLA: 'Til inne og i garasjen', ASA: 'Tåler sol og vær bedre' } as const;
/** Fargene som finnes i ASA */
export const ASAFARGER = ['Hvit', 'Svart', 'Rød', 'Grønn', 'Blå'];
export interface Bilskilt { t: string; bunn: Bilbunn; felt: keyof typeof BILFELT; kant: boolean; feste: keyof typeof BILFESTER; materiale: keyof typeof MATERIALER }
export const MAKS_BIL = 8, BILIDEER = ['EL 12345', 'PAPPAS', 'TURBO 1', 'VIGGO', 'BYÅSEN', 'KAPTEIN'];
export const bilblekk = (b: Bilbunn) => (b === 'Rød' || b === 'Svart' || b === 'Blå' ? 'Hvit' : 'Svart');
/** Bredden i mm. Høyden følger forholdet på et vanlig, smalt bilskilt, 52 × 11 cm. */
export const bilmaal = (valg?: string) => { const m = valg?.match(/^(\d{2}) cm$/), b = m ? +m[1] * 10 : 0; return b >= 120 && b <= 240 ? { b, h: Math.round(b * 11 / 52) } : null; };
const feltfarger = (s: Bilskilt) => (s.felt === 'uten' ? [] : s.felt === 'n' ? ['Blå', 'Hvit'] : ['Blå', 'Hvit', 'Rød']);
export const bilfarger = (s: Bilskilt) => [...new Set([s.bunn, bilblekk(s.bunn), ...feltfarger(s)])];
const har = <T extends object>(o: T, v: unknown): v is keyof T => typeof v === 'string' && Object.hasOwn(o, v);
export function lesBilskilt(r: any): Bilskilt | string {
  if (!r || !har(BILBUNN, r.bunn) || !har(BILFELT, r.felt) || !har(BILFESTER, r.feste) || !har(MATERIALER, r.materiale)) return 'Skiltet har et ugyldig valg.';
  const t = String(r.t ?? '').toUpperCase().trim().replace(/ +/g, ' ');
  if (!t) return 'Skriv teksten til skiltet.';
  if (t.length > MAKS_BIL) return `Skiltet kan ha ${MAKS_BIL} tegn.`;
  const u = kanSettes(t); if (u) return `Tegnet «${u}» finnes ikke i skiltskriften.`;
  if (r.bunn === 'Blå' && r.felt !== 'uten') return 'Et blått skilt kan ikke ha blått felt.';
  const s: Bilskilt = { t, bunn: r.bunn, felt: r.felt, kant: r.kant === true, feste: r.feste, materiale: r.materiale };
  if (bilfarger(s).length > 4) return 'Flagget går bare på hvitt, svart og rødt skilt. Velg bare N, eller uten felt.';
  if (s.materiale === 'ASA' && !ASAFARGER.includes(s.bunn)) return `${s.bunn} finnes ikke i ASA. Velg en annen farge, eller PLA.`;
  return s;
}
export const beskrivBil = (s: Bilskilt) => [`«${s.t}»`, `${s.bunn.toLowerCase()} bunn`, s.felt === 'uten' ? 'uten felt' : `blått felt med ${s.felt === 'n' ? 'N' : 'flagg og N'}`, s.kant && 'med kant', s.materiale, BILFESTER[s.feste].toLowerCase()].filter(Boolean).join(', ');
