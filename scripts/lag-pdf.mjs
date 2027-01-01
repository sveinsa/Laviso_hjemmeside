// Lager salgsvilkår og angreskjema som PDF av teksten i Pages CMS. Serveren legger dem ved ordrebekreftelsen,
// og nettsiden lenker til de samme filene.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';

const les = (f) => JSON.parse(readFileSync(`content/${f}.json`, 'utf8'));
const butikk = les('butikk'), vilkar = les('vilkar');
// Samme kapitler og rekkefølge som på nettsiden
const kilde = readFileSync('delt/butikk.ts', 'utf8').match(/export const kapitler = \[([\s\S]*?)\] as const/)?.[1] ?? '';
const kapitler = [...kilde.matchAll(/\['(\w+)', '([^']+)'\]/g)].map((m) => [m[1], m[2]]);
if (kapitler.length < 5) throw new Error('Fant ikke kapitlene til vilkårene i delt/butikk.ts');
const selger = [butikk.selger, `Organisasjonsnummer: ${butikk.orgnr}`, `Adresse: ${String(butikk.adresse).trim().replace(/\n+/g, ', ')}`, butikk.telefon && `Telefon: ${butikk.telefon}`, `E-post: ${butikk.epost}`].filter(Boolean);

const A4 = [595.28, 841.89], KANT = 62, BREDDE = A4[0] - 2 * KANT, SVART = rgb(0.13, 0.14, 0.12), GRA = rgb(0.42, 0.43, 0.4);
async function ny(tittel) {
  const d = await PDFDocument.create();
  d.setTitle(`${tittel} - ${butikk.selger}`); d.setAuthor(butikk.selger); d.setLanguage('nb-NO');
  // Fast dato, så filen bare endres når teksten gjør det
  d.setCreationDate(new Date(0)); d.setModificationDate(new Date(0));
  const vanlig = await d.embedFont(StandardFonts.Helvetica), fet = await d.embedFont(StandardFonts.HelveticaBold), tegn = new Set(vanlig.getCharacterSet());
  // Standardskriften mangler noen få tegn, for eksempel emojier
  const rens = (s) => [...s.replace(/[\u2010\u2011\u2212]/g, '-').replace(/[\u00a0\u202f\u2009]/g, ' ')].filter((t) => tegn.has(t.codePointAt(0))).join('');
  const p = { d, vanlig, fet, side: null, y: 0 };
  p.nySide = () => { p.side = d.addPage(A4); p.y = A4[1] - KANT; };
  p.plass = (h) => { if (!p.side || p.y - h < KANT + 14) p.nySide(); };
  /** Skriver ett avsnitt med **fet** tekst og bryter linjene */
  p.avsnitt = (tekst, { str = 11, font, luft = 8, farge = SVART, linje = 1.42 } = {}) => {
    const ord = rens(tekst.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1')).split(/(\*\*[^*]+\*\*)/).filter(Boolean).flatMap((b) => { const f = b.startsWith('**'); return (f ? b.slice(2, -2) : b).split(/(\s+)/).filter(Boolean).map((t) => ({ t: /^\s/.test(t) ? ' ' : t, f: font ?? (f ? fet : vanlig) })); });
    let rad = [], b = 0;
    const skriv = () => { while (rad.at(-1)?.t === ' ') rad.pop(); if (!rad.length) return; p.plass(str * linje); p.y -= str * linje; let x = KANT; for (const o of rad) { p.side.drawText(o.t, { x, y: p.y, size: str, font: o.f, color: farge }); x += o.f.widthOfTextAtSize(o.t, str); } rad = []; b = 0; };
    for (const o of ord) { const w = o.f.widthOfTextAtSize(o.t, str); if (b + w > BREDDE && o.t !== ' ') skriv(); if (!rad.length && o.t === ' ') continue; rad.push(o); b += w; }
    skriv(); p.y -= luft;
  };
  p.tittel = (t) => p.avsnitt(t, { str: 24, font: fet, luft: 10, linje: 1.2 });
  p.under = (t) => { p.plass(70); p.y -= 8; p.avsnitt(t, { str: 14, font: fet, luft: 4 }); };
  p.tekst = (t) => { for (const a of String(t).split(/\n{2,}/)) { const l = a.split('\n').filter((x) => x.trim()); l.forEach((x, i) => p.avsnitt(x, { luft: i === l.length - 1 ? 8 : 0 })); } };
  p.ferdig = async () => {
    const s = d.getPages();
    s.forEach((side, i) => { side.drawText(`${rens(butikk.selger)}, laviso.no`, { x: KANT, y: 34, size: 9, font: vanlig, color: GRA }); const t = `Side ${i + 1} av ${s.length}`; side.drawText(t, { x: A4[0] - KANT - vanlig.widthOfTextAtSize(t, 9), y: 34, size: 9, font: vanlig, color: GRA }); });
    return d.save();
  };
  p.nySide();
  return p;
}

async function vilkarene() {
  const p = await ny('Salgsvilkår');
  p.tittel('Salgsvilkår');
  p.under('1. Parter'); p.avsnitt('Selger er:', { luft: 0 }); selger.forEach((l, i) => p.avsnitt(l, { luft: i === selger.length - 1 ? 8 : 0 }));
  p.avsnitt('Kjøper er den som har bestilt.');
  kapitler.filter(([id]) => id !== 'angreskjema').forEach(([id, navn], i) => { p.under(`${i + 2}. ${navn}`); p.tekst(vilkar[id] ?? ''); });
  p.under('Angreskjema'); p.avsnitt('Skjemaet ligger som en egen fil sammen med ordrebekreftelsen. Du finner det også på laviso.no.');
  return p.ferdig();
}

async function angreskjemaet() {
  const p = await ny('Angreskjema'), skjema = p.d.getForm();
  p.tittel('Angreskjema');
  p.avsnitt('Fyll ut og send dette skjemaet hvis du vil angre på kjøpet. Du kan skrive rett i filen, eller skrive den ut. Du kan også bruke skjemaet «Angre et kjøp» på laviso.no/shop, eller bare sende en e-post.', { luft: 12 });
  p.avsnitt('Skjemaet sendes til:', { font: p.fet, luft: 0 }); selger.filter((l) => !l.startsWith('Organisasjonsnummer') && !l.startsWith('Telefon')).forEach((l) => p.avsnitt(l, { luft: 0 }));
  p.y -= 12;
  // Overskriftene kommer fra angreskjemaet i Pages CMS: hver linje som slutter med kolon blir et felt
  const felt = String(vilkar.angreskjema).split(/\n+/).map((x) => x.trim()).filter((x) => x.endsWith(':'));
  const alle = [felt[0], 'Ordrenummer (står i ordrebekreftelsen):', ...felt.slice(1)];
  alle.forEach((navn, i) => {
    const h = i === 0 ? 74 : 26;
    p.plass(h + 40); p.avsnitt(navn, { luft: 4 });
    p.y -= h;
    if (/^Underskrift/.test(navn)) { p.side.drawLine({ start: { x: KANT, y: p.y }, end: { x: KANT + BREDDE, y: p.y }, thickness: 0.8, color: GRA }); }
    else { const f = skjema.createTextField(`felt${i + 1}`); if (i === 0) f.enableMultiline(); f.addToPage(p.side, { x: KANT, y: p.y, width: BREDDE, height: h, borderWidth: 0.8, borderColor: GRA, backgroundColor: rgb(0.97, 0.97, 0.95), textColor: SVART, font: p.vanlig }); f.setFontSize(11); }
    p.y -= 10;
  });
  p.y -= 4;
  p.avsnitt('Du kan angre i 14 dager fra dagen etter at du fikk varen. Varer som lages spesielt til deg, har ikke angrerett. Det står ved varen i ordrebekreftelsen.', { str: 10, farge: GRA });
  return p.ferdig();
}

mkdirSync('public/dokumenter', { recursive: true });
const ut = {};
for (const [navn, lag] of [['salgsvilkar', vilkarene], ['angreskjema', angreskjemaet]]) { const b = Buffer.from(await lag()); writeFileSync(`public/dokumenter/${navn}.pdf`, b); ut[navn] = b.toString('base64'); }
writeFileSync('worker/pdf.json', JSON.stringify(ut));
