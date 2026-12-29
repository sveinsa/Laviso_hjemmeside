// Reglene for navneskilt. Brukes av skiltbyggeren og av serveren.
export interface Farge { navn: string; hex: string }
export const FORMER = { rektangel: 'Avrundet', pille: 'Pille', oval: 'Oval' } as const;
export const SKRIFTER = { moderne: 'Moderne', klassisk: 'Klassisk', rund: 'Rund', skraskrift: 'Skråskrift' } as const;
export const FESTER = { skruer: 'Skruehull', tape: 'Spor til tape' } as const;
export const PLASSER = { venstre: 'Venstre', hoyre: 'Høyre', begge: 'Begge sider', over: 'Over teksten' } as const;
export const STORRELSER = { liten: 0.6, vanlig: 1, stor: 1.6 } as const;
export const MAKS_LINJER = 3, MAKS_TEGN = 24, MAKS_PUNKTER = 3000;
export const TILLATT = /^[A-ZÆØÅa-zæøå0-9 .,:;!?&+\-–/()'"«»@#°ÀÁÂÄÇÈÉÊËÍÎÏÑÒÓÔÖÙÚÛÜÝàáâäçèéêëíîïñòóôöùúûüýÿßĄĆĘŁŃŚŹŻąćęłńśźżČĐŊŠŦŽčđŋšŧž]*$/;

export interface Linjetekst { t: string; s: keyof typeof STORRELSER }
export interface Utforming {
  form: keyof typeof FORMER; linjer: Linjetekst[]; skrift: keyof typeof SKRIFTER;
  bunn: string; farge: string; kant: boolean; feste: keyof typeof FESTER;
  /** Tomt, navnet på et symbol, eller «eget» for eget bilde */
  symbol: string; plass: keyof typeof PLASSER;
  /** Omrisset av eget bilde. Hver liste er x,y,x,y … fra 0 til 1000. */
  bilde?: number[][];
}

const en = <T extends object>(o: T, v: unknown): v is keyof T => typeof v === 'string' && Object.hasOwn(o, v);

/** Leser og kontrollerer en utforming. Gir en feilmelding hvis noe ikke stemmer. */
export function lesUtforming(r: any, farger: Farge[]): Utforming | string {
  if (!r || typeof r !== 'object') return 'Skiltet mangler utforming.';
  if (!en(FORMER, r.form) || !en(SKRIFTER, r.skrift) || !en(FESTER, r.feste) || !en(PLASSER, r.plass)) return 'Skiltet har et ugyldig valg.';
  if (!farger.some((f) => f.navn === r.bunn) || !farger.some((f) => f.navn === r.farge)) return 'Velg farger på skiltet.';
  if (r.bunn === r.farge) return 'Velg to ulike farger, ellers synes ikke teksten.';
  if (!Array.isArray(r.linjer) || r.linjer.length > MAKS_LINJER) return `Skiltet kan ha ${MAKS_LINJER} linjer.`;
  const linjer: Linjetekst[] = [];
  for (const l of r.linjer) {
    const t = String(l?.t ?? '').trim().replace(/ +/g, ' ');
    if (!en(STORRELSER, l?.s)) return 'Skiltet har et ugyldig valg.';
    if (t.length > MAKS_TEGN) return `En linje kan ha ${MAKS_TEGN} tegn.`;
    if (!TILLATT.test(t)) return `«${t}» har et tegn som ikke kan printes. Emojier og spesialtegn går ikke.`;
    if (t) linjer.push({ t, s: l.s });
  }
  const symbol = String(r.symbol ?? '');
  if (!/^[a-z]{0,20}$/.test(symbol)) return 'Skiltet har et ugyldig symbol.';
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
  if (!linjer.length && !symbol) return 'Skriv en tekst, eller velg et symbol.';
  return { form: r.form, linjer, skrift: r.skrift, bunn: r.bunn, farge: r.farge, kant: r.kant === true, feste: r.feste, symbol, plass: r.plass, ...(bilde && { bilde }) };
}

/** «160 × 70 mm» til tall */
export const lesMaal = (valg: string) => {
  const m = valg.match(/(\d+)\s*[x×]\s*(\d+)/i);
  return m ? { b: +m[1], h: +m[2] } : null;
};

/** Utformingen med ord, til handlekurv, kvittering og ordreliste */
export const beskriv = (u: Utforming) => [
  u.linjer.map((l) => `«${l.t}»`).join(' / '), `${u.farge.toLowerCase()} på ${u.bunn.toLowerCase()}`, FORMER[u.form].toLowerCase(),
  u.linjer.length && `skrift: ${SKRIFTER[u.skrift].toLowerCase()}`, u.symbol && (u.symbol === 'eget' ? 'eget bilde' : `symbol: ${u.symbol}`), u.kant && 'med kant', FESTER[u.feste].toLowerCase(),
].filter(Boolean).join(', ');
