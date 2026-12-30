// Leser alt innhold fra mappen content/. Alt der redigeres i Pages CMS.
// Felter kan være tomme, så hver verdi har en trygg standard.
import forsideFil from '../content/forside.json';
import tjenesterFil from '../content/tjenester.json';
import omtalerFil from '../content/omtaler.json';
import priserFil from '../content/priser.json';
import printFil from '../content/print.json';
import omFil from '../content/om.json';
import kontaktFil from '../content/kontakt.json';
import butikkFil from '../content/butikk.json';

type Rad = Record<string, any>;
const les = (fil: unknown): Rad =>
  new Proxy((fil ?? {}) as Rad, { get: (o, k: string) => o[k] ?? '' });
const liste = (v: unknown): any[] => (Array.isArray(v) ? v.filter(Boolean) : []);

/** Veien tilbake til forsiden, siden butikken ligger på /shop/ og /shop/vilkar/ */
export const rot = location.pathname.match(/^(.*\/)shop(\/|$)/)?.[1] ?? './';

/** Bildeadresser lagres som «bilder/navn.jpg» */
export const bilde = (sti: unknown) => (sti ? rot + encodeURI(String(sti).replace(/^\.?\//, '')) : '');

export const forside = les(forsideFil);
export const tjenester = les(tjenesterFil);
export const priser = les(priserFil);
export const print3d = les(printFil);
export const om = les(omFil);
export const kontakt = les(kontaktFil);
export const butikk = les(butikkFil);

export const tjenesteliste = liste(tjenester.tjenester).map(les);
export const omtaler = les(omtalerFil);
export const omtaleliste = liste(omtaler.omtaler).map(les).filter((o) => o.sitat);
export const avsnitt = liste(tjenester.avsnitt).map(les);
export const prislinjer = liste(priser.linjer).map(les);
export const printbilder = liste(print3d.bilder).map(les).filter((b) => b.bilde);
export const printliste = liste(print3d.liste).map(String);

export const galleri = {
  forside: 'https://sveinsa.github.io/Laviso-galleri-forside/',
  alle: 'https://sveinsa.github.io/Galleri/',
};

export interface Post { id: string; tittel: string; dato: string; bilder: string[]; html: string; test: boolean }

const filer = import.meta.glob('../content/aktuelt/*.md', { eager: true, import: 'default' }) as Record<string, Rad>;
const allePoster: Post[] = Object.entries(filer)
  .filter(([, p]) => !p.skjult)
  .map(([id, p]) => ({ id, tittel: String(p.tittel ?? ''), dato: String(p.dato ?? ''), bilder: [p.bilde, ...liste(p.flere_bilder)].filter(Boolean).map(bilde), html: String(p.html ?? ''), test: !!p.test }))
  .sort((a, b) => b.dato.localeCompare(a.dato) || b.id.localeCompare(a.id));
const ekte = allePoster.filter((p) => !p.test);

// Testpostene forsvinner av seg selv når den første ekte posten er lagt inn
export const poster = ekte.length > 0 ? ekte : allePoster;

declare const __BYGGET__: string;
export const oppdatert = __BYGGET__;
