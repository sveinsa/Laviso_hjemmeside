// All fast tekst på siden ligger her. Nyhetene skrives på GitHub, se README.
import nyheter from '../nyheter.json';
import testposter from '../testposter.json';

export const oppdatert = '29.12.2026';

export const kontakt = {
  telefon: '957 29 641',
  instagram: 'https://www.instagram.com/laviso.no',
  skjema: 'https://docs.google.com/forms/d/e/1FAIpQLSc4I0ZsNqjToKkiStzKrmHB_a6s7f46DZf-_mnzUuXAgd1tww/viewform',
};

export const galleri = {
  forside: 'https://sveinsa.github.io/Laviso-galleri-forside/',
  alle: 'https://sveinsa.github.io/Galleri/',
};

export const meny = [
  { id: 'start', navn: 'Start' },
  { id: 'om', navn: 'Om' },
  { id: 'produkter', navn: 'Produkter' },
  { id: 'galleri', navn: 'Galleri' },
  { id: '3d-print', navn: '3D-print', merke: 'Nyhet' },
  { id: 'aktuelt', navn: 'Aktuelt' },
  { id: 'priser', navn: 'Priser' },
  { id: 'kontakt', navn: 'Kontakt' },
];

export const start = [
  'Behov for sportsfotograf på Byåsen/Trondheim?',
  'Sport, portrett, konfirmant, eller kanskje sporty konfirmant?',
];

export const om = [
  'Jeg heter Svein Sæterbø og bor med flokken min på Byåsen i Trondheim. Etter mange år som ivrig amatørfotograf etablerte jeg eget foretak for å kunne ta på meg oppdrag som fotograf.',
  'Typiske jobber så langt har vært sportsfoto, portrettfoto og innholdsproduksjon for arrangementer. Astrofoto har jeg også brukt mye tid på. De siste årene har jeg levert tusenvis av bilder som frivillig fotograf til idretten i Trondheim.',
  'Jeg har også lang erfaring som dronefotograf. Som ingeniør i Asplan Viak har jeg fagansvaret for ca. 30 dronepiloter rundt omkring i landet. Jeg har selv brukt drone i yrkessammenheng siden 2015, både til foto, film og mapping.',
];

export const oppdrag = [
  'Sportsfoto',
  'Portrett (konfirmant, familie, foto av kidsa, lagfoto osv.)',
  'Dronefoto* (foto og film av f.eks. idrettsarrangementer, boliger, byggeplasser osv.)',
  'Prosjekt (bygg, samferdsel og infrastruktur)',
  'Film (arrangementer, prosjekter)',
];

export const slikJobberJeg = [
  'Jeg selger i utgangspunktet ikke enkeltbilder, men en helhetlig løsning på oppdraget. Før fotografering eller filming blir vi enige om et budsjett eller en fastpris basert på antatt tidsbruk.',
  'Jeg setter ingen begrensning på antall filer eller minutter med film du som kunde får levert. Tilgang til de digitale filene inngår alltid i prisen for oppdraget.',
];

export const enkeltbilder = [
  'Det er også mulig å avtale rettigheter til å bruke enkeltbilder du finner på hjemmesiden eller andre steder. Ta bare kontakt dersom dette er aktuelt.',
  'Jeg kan også hjelpe deg med print av bilder hos en lokal leverandør her i Trondheim.',
];

export const print3d = {
  innledning: 'Nå kan du også få 3D-print hos meg, i flere farger og med eller uten ramme.',
  liste: [
    'Terrengmodeller (f.eks. Bymarka med skiløyper, veier og vann)',
    'Bymodeller (f.eks. Trondheim sentrum med bygninger og bruer)',
    'Puslespill (f.eks. kart over nærområdet ditt)',
    'Leker og andre småting',
    'Din egen idé eller fil',
  ],
  pris: 'Prisen avhenger av størrelse, antall farger og hvor mye som må tegnes. Du får en pris før jeg setter i gang.',
};

export const priser = {
  timepris: 'Kr 1 300,- inkl. mva.',
  eksempel: 'Vi avtaler fotografering av konfirmanten din som gjerne vil ha et motiv der han svever (i dress eller bunad) på sykkel over hoppet i Nilsbyen:',
  regnestykke: ['Rigging og fotografering: 2 timer', 'Etterbehandling og klargjøring: 2 timer', 'Totalt: 4 timer à kr 1 300,- = kr 5 200,-'],
  levering: 'I dette tilfellet vil du typisk få levert 5–10 høyoppløselige JPG-filer til fri egenbruk.',
  garanti: 'Jeg leverer kun bilder du er strålende fornøyd med – er du ikke fornøyd, koster det deg ingenting.',
};

export interface Post { id: number; tittel: string; dato: string; html: string; test?: boolean }
// Testpostene forsvinner av seg selv når den første ekte posten er lagt inn
export const poster: Post[] = nyheter.length > 0 ? (nyheter as Post[]) : testposter;

/** Teksten søkefeltet leter i, per side. */
export const sokbart: Record<string, string[]> = {
  start,
  om,
  produkter: [...oppdrag, ...slikJobberJeg, ...enkeltbilder],
  galleri: ['Sport & action, portrett, drone, astro og andre bilder'],
  '3d-print': [print3d.innledning, ...print3d.liste, print3d.pris],
  aktuelt: poster.map((p) => `${p.tittel}: ${p.html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()}`),
  priser: [`Timepris: ${priser.timepris}`, priser.eksempel, ...priser.regnestykke, priser.levering, `Fornøydgaranti: ${priser.garanti}`],
  kontakt: [`Kontaktskjema eller mobil ${kontakt.telefon}`],
};
