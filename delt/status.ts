// Reglene for statusskilt med egen tekst. Brukes av byggeren og av serveren.
import { TILLATT, type Farge } from './skilt';
/** Teksten og bakgrunnen til venstre og til høyre. Linjeskift i teksten gir ny linje. */
export interface Statusskilt { tekst: [string, string]; bakgrunn: [string, string] }
export const MAKS_STATUS = 30, STATUSLINJER = 3;
export const STATUSIDEER: Statusskilt[] = [
  { tekst: ['Rent', 'Skittent'], bakgrunn: ['Grønn', 'Rød'] },
  { tekst: ['Ledig', 'Opptatt'], bakgrunn: ['Grønn', 'Rød'] },
  { tekst: ['Kom inn', 'Ikke forstyrr'], bakgrunn: ['Blå', 'Rød'] },
  { tekst: ['Hjemme', 'På tur'], bakgrunn: ['Blå', 'Gul'] },
];
/** Teksten er hvit på mørk bakgrunn og svart på lys, så den alltid er lett å lese */
export const statusblekk = (bakgrunn: string) => (['Hvit', 'Gul', 'Beige', 'Rosa', 'Grå'].includes(bakgrunn) ? 'Svart' : 'Hvit');
/** Hvit er bakplaten i panelet, og er alltid med. Resten av skiltet er grått og printes for seg. */
export const panelfarger = (s: Statusskilt) => [...new Set(['Hvit', ...s.bakgrunn, ...s.bakgrunn.map(statusblekk)])];
export function lesStatus(r: any, farger: Farge[]): Statusskilt | string {
  if (!Array.isArray(r?.tekst) || r.tekst.length !== 2 || !Array.isArray(r.bakgrunn) || r.bakgrunn.length !== 2) return 'Skriv teksten til skiltet.';
  const tekst = r.tekst.map((t: unknown) => String(t ?? '').split('\n').map((l) => l.trim().replace(/ +/g, ' ')).filter(Boolean).join('\n')) as [string, string];
  for (const [i, t] of tekst.entries()) {
    const side = i ? 'til høyre' : 'til venstre', l = t.split('\n');
    if (!t) return `Skriv teksten ${side}.`;
    if (t.length > MAKS_STATUS) return `Teksten ${side} kan ha ${MAKS_STATUS} tegn.`;
    if (l.length > STATUSLINJER) return `Teksten ${side} kan ha ${STATUSLINJER} linjer.`;
    if (l.some((x) => !TILLATT.test(x))) return `Teksten ${side} har et tegn som ikke kan printes. Emojier og spesialtegn går ikke.`;
  }
  if (r.bakgrunn.some((b: unknown) => !farger.some((f) => f.navn === b))) return 'Velg bakgrunnsfarger.';
  return { tekst, bakgrunn: [r.bakgrunn[0], r.bakgrunn[1]] };
}
export const beskrivStatus = (s: Statusskilt) => s.tekst.map((t, i) => `${i ? 'til høyre' : 'til venstre'} «${t.replace(/\n/g, ' / ')}» på ${s.bakgrunn[i].toLowerCase()} bakgrunn`).join(', ');
