// Former til stedsnavnskilt, visningsskilt og bilskilt. Motivene males lag på lag, og deles så i én ren form per filament.
import { bilblekk, bilfarger, STOR_BIL, type Bilskilt } from '../../delt/bilskilt';
import { settTekst, symbolfarger, veifarger, veifeil, veioppsett, vegtekst, type Pil, type Veiskilt } from '../../delt/veiskilt';
import { aapne, areal, avrundet, ellipse, flytt, HODE, inn, slaSammen, tilFlater, type Flate, type P, type Skilt } from './geometri';
import data from './veisymboler.json';

type Glyfer = Record<string, { b: number; p: P[][] }>;
type Strok = { farge: string; /** Partallsregel: et omriss inni et annet blir hull */ p: P[][]; /** Det som må overleve på 0,4 mm dyse */ hva?: 'tekst' | 'symbol' };
const symboler = data.symboler as unknown as Record<string, { boks: string; lag: [string, number[][]][] }>, piler = data.piler as unknown as Record<'opp' | 'sving', P[]>;
export const lastTrafikk = () => import('./skrift-trafikk.json').then((m) => m.default as unknown as Glyfer);

const rute = (x: number, y: number, b: number, h: number, r: number): P[] => avrundet(b, h, r).map(([a, c]) => [a + x + b / 2, c + y + h / 2] as P);
const tekst = (g: Glyfer, t: string, x: number, y: number, k: number): P[][] => settTekst(t).tegn.flatMap(({ c, x: dx }) => (g[c]?.p ?? []).map((q) => q.map(([a, b]) => [x + (dx + a / 1000) * k, y + (b / 1000) * k] as P)));
const snu = (p: P[], grader: number): P[] => { const v = (grader * Math.PI) / 180, c = Math.cos(v), s = Math.sin(v); return p.map(([x, y]) => [x * c - y * s, x * s + y * c]); };
const speil = (p: P[]): P[] => p.map(([x, y]) => [-x, y]);
export const pilform = (p: Pil): P[] => ({ opp: () => piler.opp, ned: () => snu(piler.opp, 180), venstre: () => snu(piler.opp, -90), hoyre: () => snu(piler.opp, 90), skrav: () => snu(piler.opp, -45), skrah: () => snu(piler.opp, 45), svingv: () => piler.sving, svingh: () => speil(piler.sving) })[p]();

/** Deler strøkene i rene former. Det som males sist, ligger øverst. Platen er fargen som ikke males. */
function del(strok: Strok[], farger: string[], flyttes: [number, number]): { flater: Flate[][]; feil: string } {
  const [dx, dy] = flyttes, per: any[][] = farger.map(() => []), over: { farge: string; ren: any[] }[] = []; let feil = '';
  for (const s of [...strok].reverse()) {
    const hel = slaSammen(s.p.map((q) => q.map(([x, y]) => [x - dx, y - dy] as P)), true);
    // Smale sprekker lukkes, og streker dysen ikke klarer, tas bort
    const ren = s.hva ? aapne(flytt(flytt(hel, 0.2), -0.2), s.hva === 'tekst' ? 0.5 : 0.4) : hel;
    if (s.hva && areal(ren) < areal(hel) * (s.hva === 'tekst' ? 0.93 : 0.86)) feil ||= s.hva === 'tekst' ? 'Teksten blir for liten til å printes. Velg et bredere skilt, eller skriv kortere.' : 'Symbolet får for små detaljer i denne størrelsen. Velg et bredere skilt, eller et enklere symbol.';
    // Kuttes mot andre farger som ligger over. 0,05 mm luft holder formene fra hverandre i modellen.
    const i = farger.indexOf(s.farge), dekker = over.filter((x) => x.farge !== s.farge).flatMap((x) => x.ren);
    if (i) for (const f of tilFlater(ren, dekker.length ? flytt(dekker, 0.05) : [])) per[i].push(...inn2(f));
    over.push({ farge: s.farge, ren });
  }
  return { feil, flater: per.map((l) => (l.length ? tilFlater(l) : [])) };
}
const inn2 = (f: Flate) => [inn(f.ytre), ...f.hull.map(inn)];

export function lagVeiskilt(mm: number, s: Veiskilt, g: Glyfer): { skilt: Skilt; farger: string[] } {
  const o = veioppsett(s, mm), { H, b, h } = o, farger = veifarger(s), lysbord = s.bunn === 'bla' || s.bunn === 'brun';
  const bunn = { gul: 'Gul', bla: 'Blå', hvit: 'Hvit', brun: 'Brun' }[s.bunn], blekk = lysbord ? 'Hvit' : 'Svart', strok: Strok[] = [], bord = Math.max(0.8, H / 7);
  o.felt.forEach((f, i) => {
    if (lysbord) {
      // Hvit kant helt ut. Platen er hvit, og feltet males med bunnfargen.
      const oppe = i ? bord / 2 : bord, nede = i < o.felt.length - 1 ? bord / 2 : bord;
      const x0 = bord, x1 = b - bord, y0 = f.y + oppe, y1 = f.y + f.h - nede;
      if (o.spiss) { const sp = 1.9 * H, my = f.y + f.h / 2, p: P[] = [[sp, y0], [x1, y0], [x1, y1], [sp, y1], [0.25 * H, my]]; strok.push({ farge: bunn, p: [o.spiss === 'v' ? p : p.map(([x, y]) => [b - x, y] as P)] }); }
      else strok.push({ farge: bunn, p: [rute(x0, y0, x1 - x0, y1 - y0, H / 7)] });
    } else {
      const u = Math.max(0.6, H / 14), ytre = rute(u, f.y + u, b - 2 * u, f.h - 2 * u, 0.26 * H), i0 = u + bord, indre = rute(i0, f.y + i0, b - 2 * i0, f.h - 2 * i0, 0.13 * H);
      if (o.spiss) {
        // Svarte hjørner, med feltet som en spiss helt ut til kanten
        const sp = 1.9 * H, my = f.y + f.h / 2, p: P[] = [[sp, f.y + i0], [b - i0 - 0.1 * H, f.y + i0], [b - i0, f.y + i0 + 0.1 * H], [b - i0, f.y + f.h - i0 - 0.1 * H], [b - i0 - 0.1 * H, f.y + f.h - i0], [sp, f.y + f.h - i0], [0.25 * H, my]];
        strok.push({ farge: 'Svart', p: [ytre] }, { farge: bunn, p: [o.spiss === 'v' ? p : p.map(([x, y]) => [b - x, y] as P)] });
      } else strok.push({ farge: 'Svart', p: [ytre, indre] });
    }
  });
  for (const d of o.deler) {
    if (d.slag === 'tekst') strok.push({ farge: blekk, p: tekst(g, d.t, d.x, d.y, d.k), hva: 'tekst' });
    else if (d.slag === 'pil') strok.push({ farge: blekk, p: [pilform(d.pil).map(([x, y]) => [d.x + (x / 1000) * H, d.y + (y / 1000) * H] as P)] });
    else if (d.slag === 'symbol') {
      const B = (12 / 7) * H, q = symboler[d.id];
      strok.push({ farge: q.boks, p: [rute(d.x, d.y, B, B, 0.2 * H)] });
      for (const [farge, stier] of q.lag) strok.push({ farge, hva: 'symbol', p: stier.map((k) => k.reduce<P[]>((r, v, i) => (i % 2 ? r : [...r, [d.x + (v / 1000) * B, d.y + (k[i + 1] / 1000) * B] as P]), [])) });
    } else {
      const B = (12 / 7) * H, [bak, for_] = d.k === 'f' ? ['Hvit', 'Svart'] : ['Grønn', 'Hvit'], u = Math.max(0.45, 0.045 * H), t = Math.max(0.5, 0.075 * H), v = vegtekst(d), tb = settTekst(v).b * 0.86 * H;
      strok.push({ farge: bak, p: [rute(d.x, d.y, d.b, B, 0.1 * H)] }, { farge: for_, p: [rute(d.x + u, d.y + u, d.b - 2 * u, B - 2 * u, 0.22 * H), rute(d.x + u + t, d.y + u + t, d.b - 2 * (u + t), B - 2 * (u + t), 0.14 * H)] });
      const hoy = d.k === 'e' ? 0.86 : 0.86 * 0.857; strok.push({ farge: for_, p: tekst(g, v, d.x + (d.b - tb) / 2, d.y + B / 2 + (hoy / 2) * H, 0.86 * H), hva: 'tekst' });
    }
  }
  // Rundt skruehullene er det platen som synes, så hodene ikke treffer et fargeskille
  for (const [x, y] of o.skruer) strok.push({ farge: farger[0], p: [ellipse(x, y, HODE + 0.5, HODE + 0.5)] });
  const r = del(strok, farger, [b / 2, h / 2]), skruer = o.skruer.map(([x, y]) => [x - b / 2, y - h / 2] as P), lommer: Skilt['lommer'] = [];
  if (s.feste === 'tape') { const lh = Math.min(20, h - 12); for (const y of h >= 75 ? [-h / 4, h / 4] : [0]) lommer.push({ x: -b / 2 + 8, y: y - lh / 2, b: b - 16, h: lh }); }
  const plate = avrundet(b, h, Math.max(1, (2 / 7) * H));
  return { farger, skilt: { b, h, plate, skruer, lommer, relieff: r.flater[1] ?? [], aksent: r.flater[2] ?? [], tredje: r.flater[3] ?? [], innfelt: true, feil: veifeil(s, mm) || r.feil } };
}

export function lagBilskilt(mal: { b: number; h: number }, s: Bilskilt, g: Glyfer): { skilt: Skilt; farger: string[] } {
  const { b, h } = mal, farger = bilfarger(s), strok: Strok[] = [], blekk = bilblekk(s.bunn), r = h * 0.11, ut = 0.9, kant = s.kant ? Math.max(0.9, h * 0.028) : 0;
  if (s.kant) strok.push({ farge: blekk, p: [rute(ut, ut, b - 2 * ut, h - 2 * ut, r), rute(ut + kant, ut + kant, b - 2 * (ut + kant), h - 2 * (ut + kant), r - kant)] });
  const i = ut + kant + (s.kant ? 0.9 : 0), fb = s.felt === 'uten' ? 0 : h * 0.4;
  if (fb) {
    const fh = h - 2 * i, cx = i + fb / 2; strok.push({ farge: 'Blå', p: [rute(i, i, fb, fh, Math.max(1, r - kant - 0.9))] });
    const nk = h * (s.felt === 'n' ? 0.3 : 0.26), nb = settTekst('N').b * nk; strok.push({ farge: 'Hvit', p: tekst(g, 'N', cx - nb / 2, s.felt === 'n' ? h / 2 + nk / 2 : h - i - h * 0.11, nk), hva: 'tekst' });
    if (s.felt === 'flagg') {
      // Flagget er 22 × 16 ruter. Rødt med hvitt kors, og blått kors inni.
      const e = (fb - h * 0.07) / 22, x = cx - 11 * e, y = i + h * 0.09, kors = (d: number): P[][] => { const a = (x0: number, y0: number, x1: number, y1: number): P[] => [[x + x0 * e, y + y0 * e], [x + x1 * e, y + y0 * e], [x + x1 * e, y + y1 * e], [x + x0 * e, y + y1 * e]]; return [a(6 + d, 0, 10 - d, 16), a(0, 6 + d, 22, 10 - d)]; };
      strok.push({ farge: 'Rød', p: [[[x, y], [x + 22 * e, y], [x + 22 * e, y + 16 * e], [x, y + 16 * e]]] }, ...kors(0).map((q): Strok => ({ farge: 'Hvit', p: [q] })), ...kors(1).map((q): Strok => ({ farge: 'Blå', p: [q] })));
    }
  }
  const skruer: P[] = [], hull: P[][] = [], lommer: Skilt['lommer'] = [], side = i + fb, kanthull = s.feste === 'skruer' ? 10.5 : 0;
  if (kanthull) skruer.push([side + 6 - b / 2, 0], [b / 2 - i - 5.5, 0]);
  if (s.feste === 'strips') for (const x of [side + 5, b - i - 5]) for (const y of [i + 3.3, h - i - 3.3]) hull.push(ellipse(x - b / 2, y - h / 2, 2.2, 2.2, 36));
  if (s.feste === 'tape' && b === STOR_BIL) for (const x of [-b / 2 + 12, 56]) for (const y of [-35, 15]) lommer.push({ x, y, b: b / 2 - 68, h: 20 });
  else if (s.feste === 'tape') { const lh = Math.min(20, h - 10); lommer.push({ x: -b / 2 + 8, y: -lh / 2, b: b - 16, h: lh }); }
  // Tall og bokstaver er like høye på bilskilt, mens tallene er 6/7 i skiltskriften
  const tegn: { c: string; x: number; k: number }[] = []; let x = 0, forrige = '';
  for (const c of s.t) { if (c === ' ') { x += 0.5; forrige = ''; continue; } const k = /\d/.test(c) ? 7 / 6 : 1; if (forrige) x += 0.17; tegn.push({ c, x, k }); x += ((g[c]?.b ?? 600) / 1000) * k; forrige = c; }
  const fra = side + Math.max(h * 0.1, kanthull + 0.5), til = b - i - Math.max(h * 0.1, kanthull + 0.5), over = /[ÅÄÖÜÁÀÈÉÊÓÒÔÚČŠŽÂ]/.test(s.t) ? 0.32 : 0, hoyde = Math.min((s.feste === 'strips' ? 0.56 : over ? 0.72 : 0.64) * h / (1 + over), (til - fra) / x), x0 = (fra + til) / 2 - (x * hoyde) / 2, y0 = h / 2 + (hoyde * (1 + over)) / 2;
  for (const t of tegn) strok.push({ farge: blekk, hva: 'tekst', p: (g[t.c]?.p ?? []).map((q) => q.map(([a, d]) => [x0 + (t.x + (a / 1000) * t.k) * hoyde, y0 + (d / 1000) * t.k * hoyde] as P)) });
  for (const [x, y] of skruer) strok.push({ farge: s.bunn, p: [ellipse(x + b / 2, y + h / 2, HODE + 0.4, HODE + 0.4)] });
  for (const q of hull) strok.push({ farge: s.bunn, p: [flytt([inn(q)], 0.5)[0].map((z: any) => [z.X / 1000 + b / 2, z.Y / 1000 + h / 2] as P)] });
  const d = del(strok, farger, [b / 2, h / 2]);
  return { farger, skilt: { b, h, plate: avrundet(b, h, r + ut), skruer, hull, lommer, relieff: d.flater[1] ?? [], aksent: d.flater[2] ?? [], tredje: d.flater[3] ?? [], innfelt: true, feil: d.feil, ...(b === STOR_BIL && { tykk: 5, todelt: true }) } };
}
