// Reglene for fareskilt, forbudsskilt og underskilt. Brukes av generatoren og av serveren.
import { FESTER, MAKS_TEGN, TILLATT, utenVeggfeste } from './skilt';

/** Motivene, gruppert slik de vises. Nummeret er skiltnummeret hos Statens vegvesen, og «kunst-» er egne motiver. */
export const FAREGRUPPER: Record<string, Record<string, string>> = {
  Dyr: { '146_1': 'Elg', '146_2': 'Rein', '146_3': 'Hjort', '146_4': 'Ku', '146_5': 'Sau', hund: 'Hund', katt: 'Katt', 'kunst-dachs': 'Dachs', 'kunst-rev': 'Rev', 'kunst-bjorn': 'Bjørn', 'kunst-ugle': 'Ugle', 'kunst-fisk': 'Fisk' },
  Folk: { '142_0': 'Barn', '140_0': 'Gangfelt', '144_0': 'Syklende', mtb: 'Terrengsyklist', '154_0': 'Skiløpere', '155_0': 'Ridende', '110_0': 'Veiarbeid' },
  'Vei og føre': {
    '156_0': 'Annen fare', '116_0': 'Glatt kjørebane', '109_0': 'Fartshump', '108_0': 'Ujevn vei', '112_0': 'Steinsprut', '152_0': 'Sidevind', '114_1': 'Ras fra høyre', '114_2': 'Ras fra venstre', '104_1': 'Bratt stigning', '104_2': 'Bratt fall',
    '100_1': 'Farlig sving til høyre', '100_2': 'Farlig sving til venstre', '102_1': 'Farlige svinger, den første til høyre', '102_2': 'Farlige svinger, den første til venstre',
    '106_1': 'Smalere vei', '106_2': 'Smalere vei på høyre side', '106_3': 'Smalere vei på venstre side', '148_0': 'Møtende trafikk', '124_0': 'Farlig veikryss', '126_0': 'Rundkjøring',
  },
  'Trafikk og steder': { '149_0': 'Kø', '135_0': 'Damplokomotiv', '134_0': 'Planovergang med bom', '139_0': 'Trikk', '150_0': 'Fly', '122_0': 'Tunnel', '118_0': 'Bevegelig bru', '120_0': 'Kai eller strand' },
};
/** «f-» er egne forbudsskilt, og «fart-» er fartsgrenser som ikke finnes på offentlige skilt */
export const FORBUDGRUPPER: Record<string, Record<string, string>> = {
  'Hjemme og på hytta': { 'f-hund': 'Hunder forbudt', 'f-katt': 'Katter forbudt', 'f-royk': 'Røyking forbudt', 'f-ball': 'Ballspill forbudt', 'f-fisk': 'Fiske forbudt', 'f-kamera': 'Fotografering forbudt', 'f-note': 'Musikk forbudt', 'f-mtb': 'Terrengsykling forbudt', 'f-bil': 'Bilkjøring forbudt', '372_0': 'Parkering forbudt', '370_0': 'All stans forbudt' },
  Fartsgrense: { 'fart-5': '5 km/t', 'fart-10': '10 km/t', 'fart-15': '15 km/t', 'fart-20': '20 km/t', '362_3': '30 km/t', '362_4': '40 km/t', '362_5': '50 km/t', '362_6': '60 km/t', '362_7': '70 km/t', '362_8': '80 km/t', '362_9': '90 km/t', '362_100': '100 km/t' },
  Ferdsel: {
    '302_0': 'Innkjøring forbudt', '306_0': 'Forbudt for alle kjøretøy', '306_1': 'Forbudt for motorvogn', '306_4': 'Forbudt for motorsykkel og moped', '306_3': 'Forbudt for traktor', '306_5': 'Forbudt for lastebil', '306_6': 'Forbudt for syklende', '306_7': 'Forbudt for gående', '306_8': 'Forbudt for gående og syklende', '306_9': 'Forbudt for ridende',
    '330_1': 'Høyresving forbudt', '330_2': 'Venstresving forbudt', '332_0': 'Vending forbudt', '334_0': 'Forbikjøring forbudt', '335_0': 'Forbikjøring forbudt for lastebil',
  },
  'Mål, vekt og stopp': { '324_1': 'Stopp, kontroll', '324_2': 'Stopp, avgift', '326_0': 'Toll', '312_0': 'Breddegrense 2,3 m', '314_0': 'Høydegrense 3,5 m', '316_0': 'Lengdegrense 15 m', '318_1': 'Vektgrense 12 tonn', '318_2': 'Vektgrense for vogntog 30 t', '320_0': 'Aksellast 3 t', '322_0': 'Boggilast 10 t', '310_0': 'Tillatt totalvekt 3,5 t' },
};
const FARE: Record<string, string> = Object.assign({}, ...Object.values(FAREGRUPPER)), FORBUD: Record<string, string> = Object.assign({}, ...Object.values(FORBUDGRUPPER));
export const FAREMOTIV: Record<string, string> = { ...FARE, ...FORBUD };
export const erForbud = (motiv: string) => Object.hasOwn(FORBUD, motiv);
export const erBla = (motiv: string) => motiv === '370_0' || motiv === '372_0';
export const MAKS_UNDER = 3;
export const FAREBUNN = { hvit: 'Hvit', gul: 'Gul' } as const;
export const FAREFESTER = { uten: 'Glatt bakside', ring: FESTER.ring, skruer: FESTER.skruer, tape: FESTER.tape } as const;
export interface Fareskilt { motiv: string; bunn: keyof typeof FAREBUNN; feste: keyof typeof FAREFESTER; /** Linjene på underskiltet. Uten underskilt mangler feltet. */ under?: string[]; /** Underskiltet er printet i ett med skiltet */ fast?: boolean; /** Samme motiv på baksiden */ tosidig?: boolean }
/** Ferdige idéer kunden kan starte med */
export const FAREIDEER: { motiv: string; under: string[] }[] = [
  { motiv: '156_0', under: ['Sint fjortis'] },
  { motiv: '150_0', under: ['Pappa flyr', 'simulator'] },
  { motiv: '144_0', under: ['Pappa i lycra'] },
  { motiv: '362_5', under: ['Still going strong'] },
];
/** Mål i mm. Skiltet og et fast underskilt må få plass på byggeplaten sammen. */
export const GLIPE = 2.5, MAKS_HOYDE = 251;
export const underHoyde = (mm: number, linjer: number, fast = false) => (fast ? Math.max(16 + 6 * linjer, Math.round(mm * (0.12 + 0.12 * linjer))) : Math.max(mm < 80 ? 16 + 6 * linjer : 30, Math.round(mm * (0.16 + 0.12 * linjer))));
export const forHoyt = (mm: number, f: Fareskilt) => !!f.under && !!f.fast && mm * (erForbud(f.motiv) ? 1 : 0.8756) + GLIPE + underHoyde(mm, f.under.length, true) > MAKS_HOYDE;
/** De minste skiltene har ikke plass til skruehull eller tapespor */
export const forLite = (mm: number, f: Fareskilt) => mm < 80 && !utenVeggfeste(f.feste);
export const FOR_LITE = 'Et så lite skilt har ikke plass til skruehull eller tapespor. Velg hull til nøkkelring eller glatt bakside.';
export const FOR_HOYT = 'Skiltet blir for høyt til å printes i ett stykke. Velg færre linjer, et mindre skilt eller et løst underskilt.';

const en = <T extends object>(o: T, v: unknown): v is keyof T => typeof v === 'string' && Object.hasOwn(o, v);
export function lesFare(r: any): Fareskilt | string {
  if (!en(FAREMOTIV, r?.motiv)) return 'Velg et motiv til fareskiltet.';
  if (!en(FAREBUNN, r.bunn) || !en(FAREFESTER, r.feste)) return 'Fareskiltet har et ugyldig valg.';
  if (r.tosidig === true && !utenVeggfeste(r.feste)) return 'Et tosidig skilt kan ikke ha skruehull eller tapespor.';
  let under: string[] | undefined;
  if (r.under !== undefined) {
    if (!Array.isArray(r.under) || r.under.length > MAKS_UNDER) return `Underskiltet kan ha ${MAKS_UNDER} linjer.`;
    under = r.under.map((l: unknown) => String(l ?? '').trim().replace(/ +/g, ' ')).filter(Boolean) as string[];
    if (!under.length) return 'Skriv en tekst på underskiltet, eller velg skilt uten underskilt.';
    if (under.some((l) => l.length > MAKS_TEGN)) return `En linje på underskiltet kan ha ${MAKS_TEGN} tegn.`;
    const feil = under.find((l) => !TILLATT.test(l)); if (feil) return `«${feil}» har et tegn som ikke kan printes. Emojier og spesialtegn går ikke.`;
  }
  // Gul bunn finnes bare på fareskilt
  return { motiv: r.motiv, bunn: erForbud(r.motiv) ? 'hvit' : r.bunn, feste: r.feste, ...(under && { under, ...(r.fast === true && { fast: true }) }), ...(r.tosidig === true && { tosidig: true }) };
}
const nummer = (m: string) => { const [a, b] = m.split('_'); return /^\d/.test(m) ? ` (${a}${b === '0' || a === '362' ? '' : `.${b}`})` : ''; };
export const beskrivFare = (f: Fareskilt) => [`${erForbud(f.motiv) ? 'Forbudsskilt' : 'Fareskilt'}: ${FAREMOTIV[f.motiv]}${nummer(f.motiv)}`, !erForbud(f.motiv) && `${FAREBUNN[f.bunn].toLowerCase()} bunn`, f.tosidig ? 'tosidig' : '', !(f.tosidig && f.feste === 'uten') && FAREFESTER[f.feste].toLowerCase(), f.under && `${f.fast ? 'fast' : 'løst'} underskilt: ${f.under.map((l) => `«${l}»`).join(' / ')}`].filter(Boolean).join(', ');
/** «10 cm» til millimeter. Målet er bredden på skiltet. */
export const fareMaal = (valg?: string) => { const m = valg?.match(/^(\d{1,2}) cm$/); return m && +m[1] >= 5 && +m[1] <= 24 ? +m[1] * 10 : null; };
