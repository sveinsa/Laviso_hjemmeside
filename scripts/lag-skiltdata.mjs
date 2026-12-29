// Lager src/skilt/skrift-*.json og src/skilt/symboler.json: ferdige omriss til skiltbyggeren.
// Kjøres bare når skrifter eller symboler skal endres: node scripts/lag-skiltdata.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import opentype from 'opentype.js';
import svgpath from 'svgpath';
import * as mdi from '@mdi/js';

/** Kurver til punkter. Tetthet følger lengden. */
function flat(komm, steg) {
  const ut = []; let p = [], x = 0, y = 0;
  const til = (a, b) => { x = a; y = b; p.push([Math.round(a * 10) / 10, Math.round(b * 10) / 10]); };
  for (const k of komm) {
    const x0 = x, y0 = y;
    if (k.type === 'M') { if (p.length > 2) ut.push(p); p = []; til(k.x, k.y); }
    else if (k.type === 'L') til(k.x, k.y);
    else if (k.type === 'Q' || k.type === 'C') {
      const c = k.type === 'C', l = Math.hypot(k.x1 - x0, k.y1 - y0) + (c ? Math.hypot(k.x2 - k.x1, k.y2 - k.y1) + Math.hypot(k.x - k.x2, k.y - k.y2) : Math.hypot(k.x - k.x1, k.y - k.y1));
      const n = Math.max(2, Math.min(12, Math.ceil(l / steg)));
      for (let i = 1; i <= n; i++) {
        const t = i / n, u = 1 - t;
        c ? til(u ** 3 * x0 + 3 * u * u * t * k.x1 + 3 * u * t * t * k.x2 + t ** 3 * k.x, u ** 3 * y0 + 3 * u * u * t * k.y1 + 3 * u * t * t * k.y2 + t ** 3 * k.y)
          : til(u * u * x0 + 2 * u * t * k.x1 + t * t * k.x, u * u * y0 + 2 * u * t * k.y1 + t * t * k.y);
      }
    }
  }
  if (p.length > 2) ut.push(p);
  return ut.map((q) => q.filter((a, i) => { const b = q[(i + 1) % q.length]; return a[0] !== b[0] || a[1] !== b[1]; }));
}

const tegn = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZÆØÅabcdefghijklmnopqrstuvwxyzæøå0123456789 .,:;!?&+-–/()\'"«»@#°ÀÁÂÄÇÈÉÊËÍÎÏÑÒÓÔÖÙÚÛÜÝàáâäçèéêëíîïñòóôöùúûüýÿßĄĆĘŁŃŚŹŻąćęłńśźżČĐŊŠŦŽčđŋšŧž'];
const skrifter = { moderne: ['hanken-grotesk', 700], klassisk: ['bitter', 700], rund: ['fredoka', 600], skraskrift: ['pacifico', 400] };
for (const [navn, [fil, vekt]] of Object.entries(skrifter)) {
  const les = (d) => { const b = readFileSync(`node_modules/@fontsource/${fil}/files/${fil}-${d}-${vekt}-normal.woff`); return opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); };
  const f = [les('latin'), les('latin-ext')], s = 1000 / f[0].unitsPerEm, ut = {}, mangler = [];
  for (const t of tegn) {
    const font = f.find((x) => x.charToGlyphIndex(t) > 0);
    if (!font) { mangler.push(t); continue; }
    const g = font.charToGlyph(t);
    ut[t] = { b: Math.round(g.advanceWidth * s), p: flat(g.getPath(0, 0, 1000).commands, 45) };
  }
  // Knip mellom bokstavpar, bare der det gjør en forskjell
  const knip = {}, g = {};
  for (const t of tegn) g[t] = f[0].charToGlyph(t);
  for (const a of tegn) for (const b of tegn) { if (!f[0].charToGlyphIndex(a) || !f[0].charToGlyphIndex(b)) continue; let k = 0; try { k = Math.round(f[0].getKerningValue(g[a], g[b]) * s); } catch { /* ingen knip */ } if (Math.abs(k) >= 12) knip[a + b] = k; }
  writeFileSync(`src/skilt/skrift-${navn}.json`, JSON.stringify({ tegn: ut, knip }));
  console.log(navn, Object.keys(ut).length, 'mangler', mangler.join(''), 'knip', Object.keys(knip).length);
}

const ikoner = { hjerte: ['Hjerte', 'Heart'], hus: ['Hus', 'Home'], hytte: ['Hytte', 'CabinAFrame'], fjell: ['Fjell', 'ImageFilterHdr'], gran: ['Gran', 'PineTree'], blomst: ['Blomst', 'Flower'], tulipan: ['Tulipan', 'FlowerTulip'], sol: ['Sol', 'WhiteBalanceSunny'], snofnugg: ['Snøfnugg', 'Snowflake'], stjerne: ['Stjerne', 'Star'], pote: ['Pote', 'Paw'], hund: ['Hund', 'Dog'], katt: ['Katt', 'Cat'], hest: ['Hest', 'HorseVariant'], kanin: ['Kanin', 'Rabbit'], fugl: ['Fugl', 'Bird'], fisk: ['Fisk', 'Fish'], sommerfugl: ['Sommerfugl', 'Butterfly'], anker: ['Anker', 'Anchor'], seilbat: ['Seilbåt', 'SailBoat'], ski: ['Ski', 'SkiCrossCountry'], loper: ['Løper', 'RunFast'], sykkel: ['Sykkel', 'Bike'], ball: ['Fotball', 'Soccer'], traktor: ['Traktor', 'Tractor'], bil: ['Bil', 'Car'], kamera: ['Kamera', 'Camera'], note: ['Note', 'MusicNote'], brev: ['Brev', 'Email'], bjelle: ['Ringeklokke', 'Bell'], roykfritt: ['Røykfritt', 'SmokingOff'] };
const sym = {};
for (const [id, [navn, ikon]] of Object.entries(ikoner)) {
  const komm = []; let x = 0, y = 0, sx = 0, sy = 0;
  svgpath(mdi[`mdi${ikon}`]).abs().unarc().unshort().iterate((s, _i, cx, cy) => {
    x = cx; y = cy; const [t, ...a] = s;
    if (t === 'M') { sx = a[0]; sy = a[1]; komm.push({ type: 'M', x: a[0] * 40, y: a[1] * 40 }); }
    else if (t === 'H') komm.push({ type: 'L', x: a[0] * 40, y: y * 40 });
    else if (t === 'V') komm.push({ type: 'L', x: x * 40, y: a[0] * 40 });
    else if (t === 'L') komm.push({ type: 'L', x: a[0] * 40, y: a[1] * 40 });
    else if (t === 'C') komm.push({ type: 'C', x1: a[0] * 40, y1: a[1] * 40, x2: a[2] * 40, y2: a[3] * 40, x: a[4] * 40, y: a[5] * 40 });
    else if (t === 'Q') komm.push({ type: 'Q', x1: a[0] * 40, y1: a[1] * 40, x: a[2] * 40, y: a[3] * 40 });
  });
  sym[id] = { navn, p: flat(komm, 40) };
}
writeFileSync('src/skilt/symboler.json', JSON.stringify(sym));
console.log(Object.keys(sym).length, 'symboler');
