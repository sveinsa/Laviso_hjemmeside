// Reglene for fareskilt. Brukes av generatoren og av serveren.
import { FESTER } from './skilt';

/** Motivene, gruppert slik de vises. Nummeret er skiltnummeret hos Statens vegvesen, og «kunst-» er egne motiver. */
export const FAREGRUPPER: Record<string, Record<string, string>> = {
  Dyr: { '146_1': 'Elg', '146_2': 'Rein', '146_3': 'Hjort', '146_4': 'Ku', '146_5': 'Sau', 'kunst-katt': 'Katt', 'kunst-hund': 'Hund', 'kunst-dachs': 'Dachs', 'kunst-rev': 'Rev', 'kunst-bjorn': 'Bjørn', 'kunst-ugle': 'Ugle', 'kunst-fisk': 'Fisk' },
  Folk: { '142_0': 'Barn', '140_0': 'Gangfelt', '144_0': 'Syklende', '154_0': 'Skiløpere', '155_0': 'Ridende', '110_0': 'Veiarbeid' },
  'Vei og føre': {
    '156_0': 'Annen fare', '116_0': 'Glatt kjørebane', '109_0': 'Fartshump', '108_0': 'Ujevn vei', '112_0': 'Steinsprut', '152_0': 'Sidevind', '114_1': 'Ras fra høyre', '114_2': 'Ras fra venstre', '104_1': 'Bratt stigning', '104_2': 'Bratt fall',
    '100_1': 'Farlig sving til høyre', '100_2': 'Farlig sving til venstre', '102_1': 'Farlige svinger, den første til høyre', '102_2': 'Farlige svinger, den første til venstre',
    '106_1': 'Smalere vei', '106_2': 'Smalere vei på høyre side', '106_3': 'Smalere vei på venstre side', '148_0': 'Møtende trafikk', '124_0': 'Farlig veikryss', '126_0': 'Rundkjøring',
  },
  'Trafikk og steder': { '149_0': 'Kø', '135_0': 'Damplokomotiv', '134_0': 'Planovergang med bom', '139_0': 'Trikk', '150_0': 'Fly', '122_0': 'Tunnel', '118_0': 'Bevegelig bru', '120_0': 'Kai eller strand' },
};
export const FAREMOTIV: Record<string, string> = Object.assign({}, ...Object.values(FAREGRUPPER));
export const FAREBUNN = { hvit: 'Hvit', gul: 'Gul' } as const;
export const FAREFESTER = { ...FESTER, uten: 'Glatt bakside' } as const;
export interface Fareskilt { motiv: string; bunn: keyof typeof FAREBUNN; feste: keyof typeof FAREFESTER }

const en = <T extends object>(o: T, v: unknown): v is keyof T => typeof v === 'string' && Object.hasOwn(o, v);
export function lesFare(r: any): Fareskilt | string {
  if (!en(FAREMOTIV, r?.motiv)) return 'Velg et motiv til fareskiltet.';
  if (!en(FAREBUNN, r.bunn) || !en(FAREFESTER, r.feste)) return 'Fareskiltet har et ugyldig valg.';
  return { motiv: r.motiv, bunn: r.bunn, feste: r.feste };
}
export const beskrivFare = (f: Fareskilt) => `${FAREMOTIV[f.motiv]}${/^\d/.test(f.motiv) ? ` (${f.motiv.replace('_0', '').replace('_', '.')})` : ''}, ${FAREBUNN[f.bunn].toLowerCase()} bunn, ${FAREFESTER[f.feste].toLowerCase()}`;
/** «10 cm» til millimeter. Målet er bredden på skiltet. */
export const fareMaal = (valg?: string) => { const m = valg?.match(/^(\d{1,2}) cm$/); return m && +m[1] >= 8 && +m[1] <= 24 ? +m[1] * 10 : null; };
