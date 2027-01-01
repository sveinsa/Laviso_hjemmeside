// Reglene for navneskilt. Brukes av skiltbyggeren og av serveren.
export interface Farge { navn: string; hex: string; /** Bilde av en ferdig vare i denne fargen */ bilde?: string; /** Lite bilde på knappen i stedet for fargeprikken */ mini?: string; /** Motivet alene i stort format */ motiv?: string; /** Kort om valget */ om?: string }
export const FORMER = { rektangel: 'Avrundet', pille: 'Pille', oval: 'Oval' } as const;
export const SKRIFTER = { moderne: 'Moderne', klassisk: 'Klassisk', rund: 'Rund', skraskrift: 'Skråskrift' } as const;
export const FESTER = { skruer: 'Skruehull', tape: 'Spor til tape', ring: 'Hull til nøkkelring', uten: 'Uten hull' } as const;
/** Skruehull og tapespor går ikke sammen med trykk på begge sider */
/** Hull til nøkkelring finnes bare på den minste størrelsen, 100 × 40 mm, og egne mål som ikke er større */
export const ringPasser = (m: { b: number; h: number }) => Math.max(m.b, m.h) <= 100 && m.b * m.h <= 4000;
export const RING_STOR = 'Hull til nøkkelring finnes bare på den minste størrelsen. Velg et annet feste.';
export const utenVeggfeste = (feste: string) => feste === 'ring' || feste === 'uten';
export const PLASSER = { over: 'Over teksten', under: 'Under teksten', venstre: 'Venstre', hoyre: 'Høyre', begge: 'Begge sider' } as const;
export const STILER = { opphoyd: 'Opphøyd', innfelt: 'Innfelt' } as const;
export const STORRELSER = { liten: 0.6, vanlig: 1, stor: 1.6 } as const;
export const KUNST = {
  fjellsol: 'Fjell og sol', fjord: 'Fjord', hytte: 'Hytte i skogen', nordlys: 'Nordlys', elg: 'Elg', hund: 'Hund', dachs: 'Dachs', katt: 'Katt og måne', rev: 'Rev', bjorn: 'Bjørn', ugle: 'Ugle',
  fugler: 'Fugler på gren', fisk: 'Fisk', seilbat: 'Seilbåt', blomstereng: 'Blomstereng', folkekunst: 'Folkekunst', krans: 'Bladkrans',
} as const;
export const MAKS_LINJER = 6, MAKS_TEGN = 24, MAKS_PUNKTER = 3000;
/** Målene i mm som går på byggeplaten og fortsatt gir plass til feste */
export const MIN_B = 60, MIN_H = 30, MAKS_MAAL = 200;
export const TILLATT = /^[A-ZÆØÅa-zæøå0-9 .,:;!?&+\-–/()'"«»@#°ÀÁÂÄÇÈÉÊËÍÎÏÑÒÓÔÖÙÚÛÜÝàáâäçèéêëíîïñòóôöùúûüýÿßĄĆĘŁŃŚŹŻąćęłńśźżČĐŊŠŦŽčđŋšŧž]*$/;

export interface Linjetekst { t: string; s: keyof typeof STORRELSER }
export interface Utforming {
  form: keyof typeof FORMER; linjer: Linjetekst[]; skrift: keyof typeof SKRIFTER; stil: keyof typeof STILER;
  bunn: string; farge: string; aksent: string; kant: boolean; feste: keyof typeof FESTER;
  /** Tomt, navnet på et symbol, «kunst-…» for et motiv, eller «eget» for eget bilde */
  symbol: string; plass: keyof typeof PLASSER;
  /** Omrisset av eget bilde. Hver liste er x,y,x,y … fra 0 til 1000. */
  bilde?: number[][];
  /** Samme tekst og motiv på baksiden */
  tosidig?: boolean;
}

const en = <T extends object>(o: T, v: unknown): v is keyof T => typeof v === 'string' && Object.hasOwn(o, v);

/** Leser og kontrollerer en utforming. Gir en feilmelding hvis noe ikke stemmer. */
export function lesUtforming(r: any, farger: Farge[]): Utforming | string {
  if (!r || typeof r !== 'object') return 'Skiltet mangler utforming.';
  if (!en(FORMER, r.form) || !en(SKRIFTER, r.skrift) || !en(FESTER, r.feste) || !en(PLASSER, r.plass) || !en(STILER, r.stil)) return 'Skiltet har et ugyldig valg.';
  const finnes = (n: unknown) => farger.some((f) => f.navn === n);
  if (!finnes(r.bunn) || !finnes(r.farge) || !finnes(r.aksent)) return 'Velg farger på skiltet.';
  if (r.tosidig === true && (r.stil !== 'innfelt' || !utenVeggfeste(r.feste))) return 'Et tosidig skilt må ha innfelt tekst, og kan ikke ha skruehull eller tapespor.';
  const symbol = String(r.symbol ?? '');
  const kunst = symbol.startsWith('kunst-');
  if (kunst ? !en(KUNST, symbol.slice(6)) : !/^[a-z]{0,20}$/.test(symbol)) return 'Skiltet har et ugyldig symbol.';
  if (r.bunn === r.farge || (kunst && r.bunn === r.aksent)) return 'Platen må ha en annen farge enn teksten og motivet, ellers synes de ikke.';
  if (!Array.isArray(r.linjer) || r.linjer.length > MAKS_LINJER) return `Skiltet kan ha ${MAKS_LINJER} linjer.`;
  const linjer: Linjetekst[] = [];
  for (const l of r.linjer) {
    const t = String(l?.t ?? '').trim().replace(/ +/g, ' ');
    if (!en(STORRELSER, l?.s)) return 'Skiltet har et ugyldig valg.';
    if (t.length > MAKS_TEGN) return `En linje kan ha ${MAKS_TEGN} tegn.`;
    if (!TILLATT.test(t)) return `«${t}» har et tegn som ikke kan printes. Emojier og spesialtegn går ikke.`;
    if (t) linjer.push({ t, s: l.s });
  }
  let bilde: number[][] | undefined;
  if (symbol === 'eget') {
    if (!Array.isArray(r.bilde) || !r.bilde.length) return 'Velg et bilde først.';
    let n = 0;
    for (const k of r.bilde) {
      if (!Array.isArray(k) || k.length < 6 || k.length % 2 || (n += k.length) > MAKS_PUNKTER * 2) return 'Bildet har for mange detaljer.';
      if (!k.every((x: unknown) => typeof x === 'number' && Number.isInteger(x) && x >= 0 && x <= 1000)) return 'Bildet kunne ikke leses.';
    }
    bilde = r.bilde;
  }
  if (!linjer.length && !symbol) return 'Skriv en tekst, eller velg et motiv.';
  return { form: r.form, linjer, skrift: r.skrift, stil: r.stil, bunn: r.bunn, farge: r.farge, aksent: r.aksent, kant: r.kant === true, feste: r.feste, symbol, plass: r.plass, ...(bilde && { bilde }), ...(r.tosidig === true && { tosidig: true }) };
}

/** «160 × 70 mm» til tall */
export const lesMaal = (valg: string) => {
  const m = valg.match(/^(\d{1,3})\s*[x×]\s*(\d{1,3}) (mm|cm)$/i);
  return m ? { b: +m[1], h: +m[2] } : null;
};
export const skiltmaal = (b: number, h: number) => `${b} × ${h} mm`;
export const gyldigMaal = (m: { b: number; h: number } | null) => !!m && m.b >= MIN_B && m.b <= MAKS_MAAL && m.h >= MIN_H && m.h <= MAKS_MAAL;
/** Grunnpris pluss pris per kvadratcentimeter, avrundet til nærmeste pris som ender på 9. Alt i øre. */
export const skiltPris = (b: number, h: number, grunn: number, cm2: number) => Math.max(100, Math.round((grunn + ((b * h) / 100) * cm2) / 1000) * 1000 - 100);

/** Utformingen med ord, til handlekurv, kvittering og ordreliste */
export const beskriv = (u: Utforming) => {
  const kunst = u.symbol.startsWith('kunst-') ? KUNST[u.symbol.slice(6) as keyof typeof KUNST] : '';
  return [
    u.linjer.map((l) => `«${l.t}»`).join(' / '), `${u.farge.toLowerCase()} på ${u.bunn.toLowerCase()}`, kunst && u.aksent !== u.farge && `aksent i ${u.aksent.toLowerCase()}`, `${STILER[u.stil].toLowerCase()} tekst`, `form: ${FORMER[u.form].toLowerCase()}`,
    u.linjer.length && `skrift: ${SKRIFTER[u.skrift].toLowerCase()}`, u.symbol && (u.symbol === 'eget' ? 'eget bilde' : kunst ? `motiv: ${kunst.toLowerCase()}` : `symbol: ${u.symbol}`), u.kant && 'med kant', u.tosidig && 'tosidig', FESTER[u.feste].toLowerCase(),
  ].filter(Boolean).join(', ');
};
