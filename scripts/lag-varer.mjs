// Samler varer, butikkoppsett og vilkår i én fil som serveren (worker/) bygges med.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parse } from 'yaml';
const mappe = 'content/produkter/';
const varer = {};
for (const f of readdirSync(mappe).filter((f) => f.endsWith('.md'))) {
  const m = readFileSync(mappe + f, 'utf8').match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (m) varer[f.slice(0, -3)] = parse(m[1]) ?? {};
}
const les = (f) => JSON.parse(readFileSync(`content/${f}.json`, 'utf8'));
writeFileSync('worker/data.json', JSON.stringify({ varer, butikk: les('butikk'), vilkar: les('vilkar'), bygget: { commit: process.env.WORKERS_CI_COMMIT_SHA ?? '', tid: Date.now() } }));
// Varene som vises på forsiden
const utvalg = Object.entries(varer).filter(([, v]) => v.pa_forsiden && !v.skjult && !v.utsolgt).sort(([, a], [, b]) => (a.rekkefolge ?? 100) - (b.rekkefolge ?? 100)).map(([id, v]) => {
  const priser = (v.valg ?? []).map((x) => Number(x.pris) || Number(v.pris)).filter(Boolean), lavest = priser.length ? Math.min(...priser) : Number(v.pris);
  // Lange navn kortes ned, så alle får plass på én linje: «Klokkefeste til sykkelstyre» blir «Klokkefeste»
  return { id, tittel: v.tittel.length > 22 ? v.tittel.replace(/ (til|og) .*/, '') : v.tittel, bilde: [].concat(v.bilder ?? [])[0] ?? '', pris: lavest ? `${v.verktoy || new Set(priser).size > 1 ? 'fra ' : ''}${lavest} kr` : '', ...(v.apner && { apner: String(v.apner instanceof Date ? v.apner.toISOString() : v.apner).slice(0, 10) }) };
});
writeFileSync('src/utvalg.json', JSON.stringify(utvalg));
// Skjemaene på laviso.no/admin følger samme oppsett som Pages CMS
writeFileSync('src/skjema.json', JSON.stringify(parse(readFileSync('.pages.yml', 'utf8')).content));
