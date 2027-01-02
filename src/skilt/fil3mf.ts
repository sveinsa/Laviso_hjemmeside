// Lager en 3MF-fil med platen (filament 1), tekst, motiv og kant (filament 2) og aksent (filament 3).
import earcut from 'earcut';
import { strToU8, zipSync } from 'fflate';
import { GLIPE } from '../../delt/fareskilt';
import { panelfarger, statusblekk, type Statusskilt } from '../../delt/status';
import { PANEL, type Panel } from './status';
import { delITo, kile, type Flate3 } from './todelt';
import { ellipse, HODE, INNFELT, LOMME, RELIEFF, SKRUE, TUNGE, TYKKELSE, type Flate, type P, type Skilt } from './geometri';

class Nett {
  v: number[][] = []; t: number[][] = []; private kart = new Map<string, number>();
  // Y snus, siden skjermen har Y nedover
  punkt(x: number, y: number, z: number) {
    const p = [x, -y, z].map((n) => Math.round(n * 1e4) / 1e4 + 0), k = p.join();
    let i = this.kart.get(k);
    if (i === undefined) { i = this.v.length; this.v.push(p); this.kart.set(k, i); }
    return i;
  }
  tri(a: number, b: number, c: number) { if (a !== b && b !== c && a !== c) this.t.push([a, b, c]); }
  /** Vannrett flate. opp: normalen peker oppover. */
  lokk({ ytre, hull }: Flate, z: number, opp: boolean) {
    const alle = [ytre, ...hull].flat(), start: number[] = []; let n = ytre.length;
    for (const h of hull) { start.push(n); n += h.length; }
    const id = alle.map(([x, y]) => this.punkt(x, y, z)), t = earcut(alle.flat(), start);
    for (let i = 0; i < t.length; i += 3) {
      const [a, b, c] = [t[i], t[i + 1], t[i + 2]], [A, B, C] = [alle[a], alle[b], alle[c]];
      const mot = (B[0] - A[0]) * (A[1] - C[1]) - (A[1] - B[1]) * (C[0] - A[0]) > 0; // etter at Y er snudd
      if (mot === opp) this.tri(id[a], id[b], id[c]); else this.tri(id[a], id[c], id[b]);
    }
  }
  /** Plan flate i hvilken som helst retning, med y nedover som i resten av modellen */
  plan({ p, n }: Flate3) {
    const k = [0, 1, 2].reduce((a, i) => (Math.abs(n[i]) > Math.abs(n[a]) ? i : a), 0), [a, b] = [(k + 1) % 3, (k + 2) % 3], id = p.map((q) => this.punkt(...q)), t = earcut(p.flatMap((q) => [q[a], q[b]]), []);
    for (let i = 0; i < t.length; i += 3) {
      const [A, B, C] = [p[t[i]], p[t[i + 1]], p[t[i + 2]]], kryss = (B[a] - A[a]) * (C[b] - A[b]) - (B[b] - A[b]) * (C[a] - A[a]);
      // Y snus i filen, og da snus også omløpet
      if (kryss * n[k] < 0) this.tri(id[t[i]], id[t[i + 1]], id[t[i + 2]]); else this.tri(id[t[i]], id[t[i + 2]], id[t[i + 1]]);
    }
  }
  /** Vegg mellom to like lange kanter. utover: normalen peker bort fra midten av kanten. */
  vegg(nede: P[], z0: number, oppe: P[], z1: number, utover: boolean, /** Kanter som har egne vegger */ uten: number[] = []) {
    let ar = 0; nede.forEach(([x, y], i) => { const q = nede[(i + 1) % nede.length]; ar += x * -q[1] - q[0] * -y; });
    const rett = ar > 0 === utover;
    nede.forEach((_, i) => {
      if (uten.includes(i)) return;
      const j = (i + 1) % nede.length;
      const [a, b, c, d] = [this.punkt(...nede[i], z0), this.punkt(...nede[j], z0), this.punkt(...oppe[j], z1), this.punkt(...oppe[i], z1)];
      if (rett) { this.tri(a, b, c); this.tri(a, c, d); } else { this.tri(a, c, b); this.tri(a, d, c); }
    });
  }
  xml(id: number, navn: string, dy = 0) {
    return `<object id="${id}" type="model" name="${navn}"><mesh><vertices>${this.v.map(([x, y, z]) => `<vertex x="${x}" y="${Math.round((y + dy) * 1e4) / 1e4}" z="${z}"/>`).join('')}</vertices><triangles>${this.t.map(([a, b, c]) => `<triangle v1="${a}" v2="${b}" v3="${c}"/>`).join('')}</triangles></mesh></object>`;
  }
}

const flateinnhold = (p: P[]) => { let s = 0; p.forEach(([x, y], i) => { const q = p[(i + 1) % p.length]; s += x * q[1] - q[0] * y; }); return Math.abs(s / 2); };
const inni = ([x, y]: P, p: P[]) => { let i = false; for (let a = 0, b = p.length - 1; a < p.length; b = a++) if (p[a][1] > y !== p[b][1] > y && x < ((p[b][0] - p[a][0]) * (y - p[a][1])) / (p[b][1] - p[a][1]) + p[a][0]) i = !i; return i; };
/** Toppen av platen rundt innfelt tekst, med øyene inni bokstavene */
function rundt(plate: P[], flater: Flate[], hull: P[][]): Flate[] {
  const omraader = [plate, ...flater.flatMap((f) => f.hull)].map((ytre) => ({ ytre, hull: [] as P[][], a: flateinnhold(ytre) })).sort((x, y) => x.a - y.a);
  for (const h of [...flater.map((f) => f.ytre), ...hull]) { const a = flateinnhold(h); omraader.find((o) => o.a > a && inni(h[0], o.ytre))?.hull.push(h); }
  return omraader;
}
/** Hver kant skal deles av nøyaktig to trekanter */
function tett(n: Nett) {
  const k = new Map<number, number>(), N = n.v.length;
  for (const [a, b, c] of n.t) for (const [p, q] of [[a, b], [b, c], [c, a]]) { const i = p * N + q; if (k.has(i)) return false; k.set(i, 1); }
  for (const i of k.keys()) if (!k.has((i % N) * N + Math.floor(i / N))) return false;
  return true;
}
/** Oppdelingen i trekanter hopper av og til over en hårfin trekant i en flate. De små, flate åpningene det gir, fylles her. */
function lapp(n: Nett) {
  const kanter = new Set<string>(); for (const [a, b, c] of n.t) for (const k of [`${a},${b}`, `${b},${c}`, `${c},${a}`]) { if (kanter.has(k)) return; kanter.add(k); }
  const neste = new Map<number, number>();
  for (const k of kanter) { const [a, b] = k.split(',').map(Number); if (!kanter.has(`${b},${a}`)) { if (neste.has(b)) return; neste.set(b, a); } }
  while (neste.size) {
    const start = neste.keys().next().value!, ring = [start]; let p = neste.get(start)!; neste.delete(start);
    while (p !== start) { const q = neste.get(p); if (q === undefined) return; ring.push(p); neste.delete(p); p = q; }
    if (ring.length > 8 || new Set(ring.map((i) => n.v[i][2])).size > 1) return;
    for (let i = 1; i < ring.length - 1; i++) n.tri(ring[0], ring[i], ring[i + 1]);
  }
}
/** Bygger 3D-modellen. Skulle noe ikke bli helt tett, prøves det på nytt med en annen forskyvning. */
export function lagNett(s: Skilt) {
  const bygg = (x: Skilt, i: number) => { const r = byggEn(x, i); for (const n of [r.plate, r.tekst, r.aksent, r.tredje]) if (!tett(n)) lapp(n); return r; };
  let r = bygg(s, 1);
  for (let i = 2; i < 24 && ![r.plate, r.tekst, r.aksent, r.tredje].every(tett); i++) r = bygg(s, i);
  return r;
}

function byggEn(s: Skilt, fro: number) {
  const plate = new Nett(), tekst = new Nett(), aksent = new Nett(), tredje = new Nett();
  const T = s.tykk ?? TYKKELSE;
  const hel = (p: P[]) => p.map(([x, y]) => [Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000] as P);
  const ring = (r: number) => s.skruer.map(([x, y]) => hel(ellipse(x, y, r, r, 40)));
  const kant = hel(s.plate), nede = s.spor ? hel(s.spor.nede) : kant, smaa = ring(SKRUE), store = ring(HODE), knekk = T - (HODE - SKRUE); // 45 graders forsenkning
  const lommer = s.lommer.map((l): P[] => [[l.x, l.y], [l.x + l.b, l.y], [l.x + l.b, l.y + l.h], [l.x, l.y + l.h]]);
  // Noen bokstaver har kanter på nøyaktig samme linje, og da kan trekantene bomme på hverandre. En forskyvning på 2 tusendels mm løser det.
  let nr = fro * 1013;
  const str = 0.0014 + 0.001 * (fro < 7 ? fro : 1 + (fro % 7));
  // Hjelper ikke det, fjernes også punkter som knapt flytter linjen
  const eps = 0.004 * (Math.max(0, fro - 4) % 9);
  const glatt = (p: P[]) => { if (!eps) return p; const r = [...p]; for (let i = 0; i < r.length && r.length > 4;) { const a = r[(i + r.length - 1) % r.length], b = r[i], c = r[(i + 1) % r.length], l = Math.hypot(c[0] - a[0], c[1] - a[1]); if (l > 1e-6 && Math.abs((c[0] - a[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (c[1] - a[1])) / l < eps) r.splice(i, 1); else i++; } return r; };
  const rist = (p: P[]) => hel(glatt(p).map(([x, y]) => { nr++; return [x + str * Math.sin(nr * 12.9898), y + str * Math.sin(nr * 78.233)] as P; }));
  const deler = ([[tekst, s.relieff], [aksent, s.aksent], [tredje, s.tredje ?? []]] as const).map(([n, f]) => [n, f.map((x) => ({ ytre: rist(x.ytre), hull: x.hull.map(rist) }))] as const);
  const [z0, z1] = s.innfelt ? [T - INNFELT, T] : [T, T + RELIEFF];

  const ringen = [...(s.ring ? [ellipse(s.ring.x, s.ring.y, s.ring.r, s.ring.r, 40)] : []), ...(s.hull ?? [])].map((p) => (fro > 1 ? rist(p) : hel(p)));
  // Baksiden er speilvendt, så den leses riktig når skiltet snus
  const speil = (p: P[]) => rist(p.map(([x, y]) => [-x, y] as P));
  const bak = s.bak && s.innfelt ? ([[tekst, s.relieff], [aksent, s.aksent]] as const).map(([n, f]) => [n, f.map((x) => ({ ytre: speil(x.ytre), hull: x.hull.map(speil) }))] as const) : [];
  if (bak.length) for (const f of rundt(kant, bak.flatMap(([, fl]) => fl), ringen)) plate.lokk(f, 0, false);
  else plate.lokk({ ytre: nede, hull: [...smaa, ...lommer, ...ringen] }, 0, false);
  for (const [n, flater] of bak) for (const f of flater) {
    n.lokk(f, 0, false); n.lokk(f, INNFELT, true); plate.lokk(f, INNFELT, false);
    n.vegg(f.ytre, 0, f.ytre, INNFELT, true); plate.vegg(f.ytre, 0, f.ytre, INNFELT, false);
    for (const h of f.hull) { n.vegg(h, 0, h, INNFELT, false); plate.vegg(h, 0, h, INNFELT, true); }
  }
  for (const r of ringen) plate.vegg(r, 0, r, T, false);
  if (s.spor) { plate.vegg(kant, 0, kant, T, true, [0, kant.length - 1]); for (const f of s.spor.vegger) plate.plan(f); }
  else plate.vegg(kant, 0, kant, T, true);
  smaa.forEach((r, i) => { plate.vegg(r, 0, r, knekk, false); plate.vegg(r, knekk, store[i], T, false); });
  for (const l of lommer) { plate.vegg(l, 0, l, LOMME, false); plate.lokk({ ytre: l, hull: [] }, LOMME, false); }
  if (s.innfelt) for (const f of rundt(kant, deler.flatMap(([, fl]) => fl), [...store, ...ringen])) plate.lokk(f, T, true);
  else plate.lokk({ ytre: kant, hull: [...store, ...ringen] }, T, true);
  for (const [n, flater] of deler) for (const f of flater) {
    n.lokk(f, z0, false); n.lokk(f, z1, true);
    n.vegg(f.ytre, z0, f.ytre, z1, true);
    for (const h of f.hull) n.vegg(h, z0, h, z1, false);
    if (s.innfelt) { // fordypningen i platen
      plate.lokk(f, z0, true); plate.vegg(f.ytre, z0, f.ytre, z1, false);
      for (const h of f.hull) plate.vegg(h, z0, h, z1, true);
    }
  }
  return { plate, tekst, aksent, tredje };
}

const trygg = (s: string) => s.replace(/[<>&"']/g, '');
export function lag3mf(s: Skilt, farger: { bunn: string; farge: string; aksent: string }): Uint8Array {
  return pakk3mf('Navneskilt', [{ s, tittel: 'Navneskilt', deler: [[`Plate, ${farger.bunn}`, 1], [`Tekst og motiv, ${farger.farge}`, 2], [`Aksent, ${farger.aksent}`, 3]] }]);
}
/** Skjøten mellom skilt og fast underskilt, som en egen lukket del */
export function lagTunge(s: Skilt) {
  const n = new Nett();
  for (const f of s.tunge ?? []) { n.lokk(f, TUNGE[0], false); n.lokk(f, TUNGE[1], true); n.vegg(f.ytre, TUNGE[0], f.ytre, TUNGE[1], true); for (const h of f.hull) n.vegg(h, TUNGE[0], h, TUNGE[1], false); }
  return n;
}
/** Ett objekt per skilt, og fast underskilt i samme objekt som skiltet. deler er navn og filament for plate, tekst og aksent. Får ikke alt plass på én plate, legges resten til høyre for den. */
export function pakk3mf(tittel: string, skilt: { s: Skilt; tittel: string; deler: [string, number][] }[]): Uint8Array {
  const grupper: (typeof skilt)[] = []; for (const x of skilt) if (x.s.tunge) grupper.at(-1)!.push(x); else grupper.push([x]);
  const h = (g: typeof skilt) => g.reduce((n, x) => n + x.s.h, 0) + GLIPE * (g.length - 1);
  const hoyde = grupper.reduce((n, g) => n + h(g), 0) + 8 * (grupper.length - 1), samlet = hoyde <= 240; let y = 128 + hoyde / 2;
  const obj = grupper.map((g, nr) => {
    let topp = h(g) / 2;
    const deler = g.flatMap((x, k) => {
      const nett = lagNett(x.s), dy = topp - x.s.h / 2; topp -= x.s.h + GLIPE;
      const d = [nett.plate, nett.tekst, nett.aksent, nett.tredje].map((n, i) => ({ n, dy, navn: trygg(x.deler[i]?.[0] ?? ''), f: x.deler[i]?.[1] ?? 4, id: nr * 100 + k * 10 + i + 1 }));
      // Skjøten står sist, så den går foran det røde der de overlapper
      return [...d, ...(x.s.tunge ? [{ n: lagTunge(x.s), dy, navn: 'Skjøt', f: x.deler[0][1], id: nr * 100 + k * 10 + 5 }] : [])].filter((q) => q.n.t.length);
    });
    const midt = y - h(g) / 2; y -= h(g) + 8;
    return { id: nr * 100 + 99, tittel: g[0].tittel, deler, sted: samlet ? `128 ${Math.round(midt * 100) / 100}` : `${128 + nr * 270} 128` };
  });
  return skriv3mf(tittel, obj);
}
/** Skilt i to deler, med forsiden ned mot byggeplaten så sporet på baksiden printes uten støtte. Venstre del og kilen på den første platen, høyre del på den neste. */
export function todelt3mf(tittel: string, s: Skilt, navn: string[]): Uint8Array {
  const [v, h] = delITo(s), laas = new Nett(); for (const x of kile(s.h)) laas.plan(x);
  const halv = (x: Skilt, nr: number, side: string, sted: string) => { const n = lagNett(x); return { id: nr * 100 + 99, tittel: `${side} del`, sted, snu: x.tykk, deler: [n.plate, n.tekst, n.aksent, n.tredje].map((q, i) => ({ n: q, dy: 0, navn: trygg(`${side} ${navn[i] ?? ''}`), f: i + 1, id: nr * 100 + i + 1 })).filter((q) => q.n.t.length) }; };
  return skriv3mf(tittel, [halv(v, 0, 'Venstre', '128 83'), { id: 199, tittel: 'Kile til skjøten', sted: '128 191', deler: [{ n: laas, dy: 0, navn: trygg(`Kile, ${navn[0]}`), f: 1, id: 101 }] }, halv(h, 2, 'Høyre', '435.2 83')]);
}
/** Panelet til statusskiltet, med teksten ned mot platen slik det skal printes. Filamentene følger rekkefølgen i farger. */
export function panel3mf(p: Panel, s: Statusskilt): Uint8Array {
  const farger = panelfarger(s), nr = (f: string) => farger.indexOf(f) + 1, { bak, felt } = PANEL;
  const prisme = (flater: Flate[], z0: number, z1: number) => {
    for (let fro = 0; ; fro++) {
      const n = new Nett(); let i = fro * 977;
      const rist = (q: P[]) => q.map(([x, y]) => { i++; const d = fro ? 0.001 + 0.0005 * fro : 0; return [x + d * Math.sin(i * 12.9898), y + d * Math.sin(i * 78.233)] as P; });
      for (const f of flater.map((x) => ({ ytre: rist(x.ytre), hull: x.hull.map(rist) }))) { n.lokk(f, z0, false); n.lokk(f, z1, true); n.vegg(f.ytre, z0, f.ytre, z1, true); for (const h of f.hull) n.vegg(h, z0, h, z1, false); }
      if (!tett(n)) lapp(n);
      if (!tett(n) && fro < 12) continue;
      n.v = n.v.map(([x, y, z]) => [x, -y + 0, Math.round((bak + felt - z) * 1e4) / 1e4]); // snus rundt, ikke speilvendt
      return n;
    }
  };
  const sider = ['venstre', 'høyre'], deler = [
    { n: prisme([{ ytre: p.bak, hull: [] }], 0, bak), navn: 'Bakplate, Hvit', f: 1 },
    ...p.felt.map((x, i) => ({ n: prisme(x, bak, bak + felt), navn: `Bakgrunn ${sider[i]}, ${s.bakgrunn[i]}`, f: nr(s.bakgrunn[i]) })),
    ...p.tekst.map((x, i) => ({ n: prisme(x, bak, bak + felt), navn: `Tekst ${sider[i]}, ${statusblekk(s.bakgrunn[i])}`, f: nr(statusblekk(s.bakgrunn[i])) })),
  ].map((d, i) => ({ ...d, dy: 0, id: i + 1 }));
  return skriv3mf('Panel til statusskilt', [{ id: 99, tittel: 'Panel til statusskilt', deler, sted: '74 104' }]); // ved siden av de grå delene, som serveren legger til
}
function skriv3mf(tittel: string, obj: { id: number; tittel: string; deler: { n: Nett; dy: number; navn: string; f: number; id: number }[]; sted: string; /** Forsiden ned mot byggeplaten. Tallet er tykkelsen. */ snu?: number }[]): Uint8Array {
  const hode = '<?xml version="1.0" encoding="UTF-8"?>\n';
  const filer = {
    '[Content_Types].xml': `${hode}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>`,
    '_rels/.rels': `${hode}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>`,
    // Midt på en byggeplate på 256 × 256 mm
    '3D/3dmodel.model': `${hode}<model unit="millimeter" xml:lang="nb-NO" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><metadata name="Title">${tittel}</metadata><metadata name="Designer">Sæterbø Foto &amp; Print, laviso.no</metadata><resources>${obj.map((o) => `${o.deler.map((d) => d.n.xml(d.id, d.navn, d.dy)).join('')}<object id="${o.id}" type="model" name="${o.tittel}"><components>${o.deler.map((d) => `<component objectid="${d.id}"/>`).join('')}</components></object>`).join('')}</resources><build>${obj.map((o) => `<item objectid="${o.id}" transform="${o.snu ? `1 0 0 0 -1 0 0 0 -1 ${o.sted} ${o.snu}` : `1 0 0 0 1 0 0 0 1 ${o.sted} 0`}"/>`).join('')}</build></model>`,
    'Metadata/model_settings.config': `${hode}<config>${obj.map((o) => `<object id="${o.id}"><metadata key="name" value="${o.tittel}"/><metadata key="extruder" value="${o.deler[0].f}"/>${o.deler.map((d) => `<part id="${d.id}" subtype="normal_part"><metadata key="name" value="${d.navn}"/><metadata key="extruder" value="${d.f}"/></part>`).join('')}</object>`).join('')}</config>`,
  };
  return zipSync(Object.fromEntries(Object.entries(filer).map(([k, v]) => [k, strToU8(v)])), { level: 6 });
}
