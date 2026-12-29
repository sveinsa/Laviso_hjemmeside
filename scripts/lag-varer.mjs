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
writeFileSync('worker/data.json', JSON.stringify({ varer, butikk: les('butikk'), vilkar: les('vilkar') }));
