// Gjør en utforming om til former i millimeter. Forhåndsvisningen og 3MF-filen bruker de samme formene.
import ClipperLib from 'clipper-lib';
import { STORRELSER, type Utforming } from '../../delt/skilt';
import { erBla, erForbud, FOR_HOYT, forHoyt, GLIPE, underHoyde, type Fareskilt } from '../../delt/fareskilt';
import forbudstegninger from './forbudsskilt.json';
import faretegninger from './fareskilt.json';
import kunst from './kunst.json';
import symboler from './symboler.json';

export type P = [number, number];
/** Ytterkant og hull */
export interface Flate { ytre: P[]; hull: P[][] }
export interface Skilt { b: number; h: number; plate: P[]; skruer: P[]; lommer: { x: number; y: number; b: number; h: number }[]; relieff: Flate[]; aksent: Flate[]; innfelt: boolean; feil: string; /** Rett hull tvers gjennom, til nøkkelring */ ring?: { x: number; y: number; r: number }; /** Fargene ligger også i baksiden, speilvendt så de leses riktig */ bak?: boolean }
export interface Skrift { tegn: Record<string, { b: number; p: number[][][] }>; knip: Record<string, number> }

/** Mål for en 0,4 mm dyse og 0,2 mm lag */
export const TYKKELSE = 3, RELIEFF = 1, /** Dybden på innfelte farger. Fire lag dekker, og gir færrest mulig fargeskift. */ INNFELT = 0.8, LOMME = 0.8, SKRUE = 2.1, HODE = 4.2;
const MINSTE = 0.7; // tynneste strek som blir pen
const S = 1000;
const inn = (p: P[]) => p.map(([X, Y]) => ({ X: Math.round(X * S), Y: Math.round(Y * S) }));
const ut = (p: any[]): P[] => p.map((q) => [q.X / S, q.Y / S]);

export function ellipse(cx: number, cy: number, rx: number, ry: number, n = 72): P[] {
  return Array.from({ length: n }, (_, i) => { const v = (i / n) * 2 * Math.PI; return [cx + rx * Math.cos(v), cy + ry * Math.sin(v)] as P; });
}
function avrundet(b: number, h: number, r: number, inn = 0): P[] {
  const x0 = -b / 2 + inn, y0 = -h / 2 + inn, x1 = -x0, y1 = -y0, R = Math.max(0.5, r - inn), p: P[] = [];
  for (const [cx, cy, fra] of [[x1 - R, y1 - R, 0], [x0 + R, y1 - R, 1], [x0 + R, y0 + R, 2], [x1 - R, y0 + R, 3]])
    for (let i = 0; i <= 14; i++) { const v = ((fra + i / 14) * Math.PI) / 2; p.push([cx + R * Math.cos(v), cy + R * Math.sin(v)]); }
  return p.filter((a, i) => { const q = p[(i + 1) % p.length]; return Math.hypot(a[0] - q[0], a[1] - q[1]) > 0.01; });
}
const omriss = (b: number, h: number, form: Utforming['form'], d = 0) =>
  form === 'oval' ? ellipse(0, 0, b / 2 - d, h / 2 - d, 160) : avrundet(b, h, form === 'pille' ? Math.min(b, h) / 2 : Math.min(8, h / 6, b / 6), d);

function slaSammen(stier: P[][], partall = false) {
  const c = new ClipperLib.Clipper(), tre: any[] = [];
  c.AddPaths(stier.map(inn), ClipperLib.PolyType.ptSubject, true);
  const f = partall ? ClipperLib.PolyFillType.pftEvenOdd : ClipperLib.PolyFillType.pftNonZero;
  c.Execute(ClipperLib.ClipType.ctUnion, tre, f, f);
  return tre;
}
function flytt(stier: any[], mm: number) {
  const o = new ClipperLib.ClipperOffset(2, 0.02 * S), r: any[] = [];
  o.AddPaths(stier, ClipperLib.JoinType.jtRound, ClipperLib.EndType.etClosedPolygon);
  o.Execute(r, mm * S);
  return r;
}
const areal = (s: any[]) => Math.abs(ClipperLib.JS.AreaOfPolygons(s)) / S / S;
/** Tar bort alt som er tynnere enn det printeren klarer */
const aapne = (s: any[], mm: number) => flytt(flytt(s, -mm / 2), mm / 2);

const boks = (p: P[][]) => {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const s of p) for (const [x, y] of s) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return { x0, y0, x1, y1, b: x1 - x0, h: y1 - y0 };
};
const passInn = (p: P[][], cx: number, cy: number, B: number, H: number, maks = Infinity) => {
  const k = boks(p), s = Math.min(B / k.b, H / k.h, maks);
  return { s, b: k.b * s, h: k.h * s, p: p.map((q) => q.map(([x, y]) => [cx + (x - k.x0 - k.b / 2) * s, cy + (y - k.y0 - k.h / 2) * s] as P)) };
};

/** Punkter midt på en rett strek gir åpninger i 3D-modellen, og fjernes */
function utenRette(p: any[]): any[] {
  for (let i = 0; i < p.length && p.length > 2;) {
    const a = p[(i + p.length - 1) % p.length], b = p[i], c = p[(i + 1) % p.length];
    if ((b.X - a.X) * (c.Y - b.Y) === (b.Y - a.Y) * (c.X - b.X)) { p = p.filter((_, j) => j !== i); i = Math.max(0, i - 2); } else i++;
  }
  return p;
}
const vask = (p: any[]): P[] => ut(utenRette(ClipperLib.Clipper.CleanPolygon(p, 15)));

const tilFlater = (sti: any[], bort: any[] = []): Flate[] => {
  const c = new ClipperLib.Clipper(), tre = new ClipperLib.PolyTree(), nz = ClipperLib.PolyFillType.pftNonZero;
  c.StrictlySimple = true;
  c.AddPaths(sti, ClipperLib.PolyType.ptSubject, true); if (bort.length) c.AddPaths(bort, ClipperLib.PolyType.ptClip, true);
  c.Execute(bort.length ? ClipperLib.ClipType.ctDifference : ClipperLib.ClipType.ctUnion, tre, nz, nz);
  return ClipperLib.JS.PolyTreeToExPolygons(tre)
    .map((e: any) => ({ ytre: vask(e.outer), hull: e.holes.map(vask).filter((q: P[]) => q.length > 2 && areal([inn(q)]) > 0.12) }))
    .filter((f: Flate) => f.ytre.length > 2 && areal([inn(f.ytre)]) > 0.3);
};

const hullRadius = (S1: number) => (S1 < 80 ? 2 : 2.5);
/** Fareskilt: rød trekant, lys bunn (filament 2) og svart motiv (filament 3), alt i flukt. Tegningene er 1000 brede med origo midt på grunnlinjen. */
const HOYDE = 875.6, INDRE: P[] = [[-343.6, -105.2], [343.6, -105.2], [0, -700.3]];
const TREKANT = (() => {
  const p: P[] = [], R = 35;
  for (const [cx, cy, fra] of [[465, -35, -30], [-465, -35, 90], [0, -840.6, 210]]) for (let i = 0; i <= 20; i++) { const v = ((fra + i * 6) * Math.PI) / 180; p.push([cx + R * Math.cos(v), cy + R * Math.sin(v)]); }
  return p;
})();
export function lagFareskilt(S1: number, f: Fareskilt): Skilt {
  if (erForbud(f.motiv)) return lagForbudsskilt(S1, f);
  const k = S1 / 1000, mm = (p: P[]) => p.map(([x, y]) => [x * k, (y + HOYDE / 2) * k] as P);
  let motiv: P[][];
  if (f.motiv.startsWith('kunst-')) {
    // Egne motiver skaleres så de fyller mest mulig av trekanten
    const { p } = (kunst as unknown as Record<string, { p: P[][] }>)[f.motiv.slice(6)], b = boks(p), midt = (b.x0 + b.x1) / 2, helning = 343.6 / 595.1, bunn = 34;
    const z = Math.min(...p.flat().map(([x, y]) => (343.6 - bunn * helning - 30) / (Math.abs(x - midt) + (b.y1 - y) * helning)));
    motiv = p.map((q) => q.map(([x, y]) => [(x - midt) * z, -105.2 - bunn + (y - b.y1) * z] as P));
  } else motiv = (faretegninger as unknown as Record<string, P[][]>)[f.motiv];
  const partall = !f.motiv.startsWith('kunst-'), hel = slaSammen(motiv.map(mm), partall);
  // Lyse sprekker som er for smale til å printes, lukkes. Det samme gjelder svarte streker.
  const svart = aapne(flytt(flytt(hel, 0.21), -0.21), 0.4);
  const skruer: P[] = f.feste === 'skruer' ? mm([[-435, -52], [435, -52], [0, -806]]) : [];
  const lommer: Skilt['lommer'] = [], h = HOYDE * k, r = hullRadius(S1);
  // Hullet står så langt ned fra spissen at det er minst 2 mm gods på hver side
  const ring = f.feste === 'ring' ? { x: 0, y: Math.max((-910.6 + HOYDE / 2) * k + 2 * (r + 2), -h / 2 + r + 2.2), r } : undefined;
  if (f.feste === 'tape') for (const fra of S1 >= 150 ? [9, 9 + S1 * 0.3] : [9]) {
    const lb = 2 * Math.floor(((h - fra - 20) / Math.tan(Math.PI / 3) - 5)); lommer.push({ x: -lb / 2, y: h / 2 - fra - 20, b: lb, h: 20 });
  }
  return { b: S1, h, plate: mm(TREKANT), skruer, lommer, relieff: tilFlater([inn(mm(INDRE))], flytt(svart, 0.05)), aksent: tilFlater(svart), innfelt: true, feil: areal(svart) < areal(hel) * 0.86 ? 'Motivet får for små detaljer i denne størrelsen. Velg et større skilt.' : '', ...(ring && { ring }), bak: f.tosidig };
}

/** Forbudsskilt: rødt og rundt. «o» er feltet som ikke er rødt, og «s» er det svarte i det. Diameteren er 1000. */
function lagForbudsskilt(S1: number, f: Fareskilt): Skilt {
  const { o, s } = (forbudstegninger as unknown as Record<string, { o: P[][]; s: P[][] }>)[f.motiv], k = S1 / 1000;
  const les = (p: P[][]) => slaSammen(p.map((q) => q.map(([x, y]) => [x * k, y * k] as P)), true);
  const hel = les(s), svart = hel.length ? aapne(flytt(flytt(hel, 0.21), -0.21), 0.4) : [], lys = aapne(flytt(flytt(les(o), 0.18), -0.18), 0.4);
  const lommer: Skilt['lommer'] = [];
  if (f.feste === 'tape') for (const y of S1 >= 150 ? [-S1 / 5, S1 / 5] : [0]) { const lb = 2 * Math.floor(Math.sqrt((S1 / 2) ** 2 - (Math.abs(y) + 10) ** 2) - 6); lommer.push({ x: -lb / 2, y: y - 10, b: lb, h: 20 }); }
  return { b: S1, h: S1, plate: ellipse(0, 0, S1 / 2, S1 / 2, 160), skruer: f.feste === 'skruer' ? [[0, -437 * k], [0, 437 * k]] : [], lommer, relieff: tilFlater(lys, svart.length ? flytt(svart, 0.05) : []), aksent: svart.length ? tilFlater(svart) : [], innfelt: true, feil: hel.length && areal(svart) < areal(hel) * 0.86 ? 'Motivet får for små detaljer i denne størrelsen. Velg et større skilt.' : '', ...(f.feste === 'ring' && { ring: { x: 0, y: -S1 / 2 + 2 + hullRadius(S1), r: hullRadius(S1) } }), bak: f.tosidig };
}
/** Underskilt: lys plate med svart kant og tekst, like bredt som skiltet over */
export function lagUnderskilt(S1: number, f: Fareskilt, skrift: Skrift): Skilt | undefined {
  if (!f.under) return;
  const u: Utforming = { form: 'rektangel', linjer: f.under.map((t) => ({ t, s: 'vanlig' })), skrift: 'moderne', stil: 'innfelt', bunn: 'Hvit', farge: 'Svart', aksent: 'Svart', kant: true, feste: f.feste === 'ring' || (f.fast && f.feste === 'skruer') ? 'uten' : f.feste, symbol: '', plass: 'over', tosidig: f.tosidig };
  const r = lagSkilt(S1, underHoyde(S1, f.under.length, f.fast), u, skrift);
  return r.feil ? { ...r, feil: `Underskiltet: ${r.feil.replace(', større linje eller et større skilt', ' per linje, eller velg et større skilt')}` } : r;
}

const flyttet = (s: Pick<Skilt, 'plate' | 'skruer' | 'lommer' | 'relieff' | 'aksent' | 'ring'>, dy: number) => {
  const f = (p: P[]) => p.map(([x, y]) => [x, y + dy] as P), fl = (a: Flate[]) => a.map((q) => ({ ytre: f(q.ytre), hull: q.hull.map(f) }));
  return { plate: f(s.plate), skruer: f(s.skruer), lommer: s.lommer.map((l) => ({ ...l, y: l.y + dy })), relieff: fl(s.relieff), aksent: fl(s.aksent), ring: s.ring && { ...s.ring, y: s.ring.y + dy } };
};
/** Skilt og underskilt i ett stykke: felles rød plate med en hals mellom. Feltene legges inn i den, så delene ikke kan løsne fra hverandre. */
export function lagFast(S1: number, f: Fareskilt, skrift: Skrift): Skilt {
  const over = lagFareskilt(S1, f), u = lagUnderskilt(S1, f, skrift)!, h = over.h + GLIPE + u.h, a = flyttet(over, (over.h - h) / 2), dy = (h - u.h) / 2, b = flyttet(u, dy);
  const hals = S1 * 0.18, y0 = -h / 2 + over.h - S1 * 0.05, y1 = -h / 2 + over.h + GLIPE + 3;
  const plate = slaSammen([a.plate, b.plate, [[-hals, y0], [hals, y0], [hals, y1], [-hals, y1]]].map((p) => { const s = inn(p as P[]); return ut(ClipperLib.Clipper.Area(s) < 0 ? s.reverse() : s); })).sort((p, q) => areal([q]) - areal([p]))[0];
  // Blått skilt får hvit tekst på blått felt. De andre får svart tekst og kant på lyst felt.
  const tekst = slaSammen(b.relieff.flatMap((x) => [x.ytre, ...x.hull]), true), felt = omriss(S1, u.h, 'rektangel', 2.4).map(([x, y]) => [x, y + dy] as P);
  // Halsen er lys, så skiltet og underskiltet ser ut som to skilt. En hårfin kant holder feltet inne på platen.
  const kant = hals - 0.06, mellom = tilFlater([inn([[-kant, y0], [kant, y0], [kant, y1], [-kant, y1]])], [inn(a.plate), inn(b.plate)]), bla = erBla(f.motiv);
  return { b: S1, h, plate: vask(plate), skruer: a.skruer, lommer: [...a.lommer, ...b.lommer], relieff: [...a.relieff, ...tilFlater([inn(felt)], flytt(tekst, 0.05)), ...(bla ? [] : mellom)], aksent: [...a.aksent, ...b.relieff, ...(bla ? mellom : [])], innfelt: true, feil: over.feil || u.feil || (forHoyt(S1, f) ? FOR_HOYT : ''), ...(a.ring && { ring: a.ring }), bak: f.tosidig };
}

export function lagSkilt(b: number, h: number, u: Utforming, skrift: Skrift): Skilt {
  const plate = omriss(b, h, u.form);
  let feil = '';
  const hoy = h > b * 1.15; // stående skilt
  // Skruene står midt på kortsidene. Store, brede skilt får fire.
  const dx = b / 2 - Math.max(9.5, u.form === 'oval' ? b * 0.075 : 0);
  const fire = u.form === 'rektangel' && !hoy && h >= 90, dy = h / 2 - Math.max(9.5, u.form === 'oval' && hoy ? h * 0.075 : 0);
  const skruer: P[] = u.feste !== 'skruer' ? [] : hoy ? [[0, -dy], [0, dy]] : fire ? [[-dx, -dy], [dx, -dy], [dx, dy], [-dx, dy]] : [[-dx, 0], [dx, 0]];
  // Ett hull til nøkkelring: til venstre på liggende skilt, og øverst på stående
  const rk = (u.kant ? 3.2 : 0) + 2 + 2, ringMidt = u.form === 'rektangel' ? rk + 1 : rk + 0.5;
  const ring = u.feste === 'ring' ? { x: hoy ? 0 : -b / 2 + ringMidt, y: hoy ? -h / 2 + ringMidt : 0, r: 2 } : undefined;
  // Spor til 19 mm tape på baksiden, med kant rundt så det ikke synes fra siden
  const lommer: Skilt['lommer'] = [];
  if (u.feste === 'tape') {
    const lh = Math.min(20, h - 12);
    for (const y of h >= 70 ? [-h / 4, h / 4] : [0]) {
      const Y = Math.abs(y) + lh / 2;
      const halv = u.form === 'oval' ? (b / 2) * Math.sqrt(Math.max(0, 1 - (Y / (h / 2)) ** 2)) : u.form === 'pille' ? (hoy ? (Y <= h / 2 - b / 2 ? b / 2 : Math.sqrt(Math.max(0, (b / 2) ** 2 - (Y - h / 2 + b / 2) ** 2))) : b / 2 - h / 2 + Math.sqrt(Math.max(0, (h / 2) ** 2 - Y * Y))) : b / 2;
      const lb = 2 * Math.floor(halv - 6);
      if (lb >= 25) lommer.push({ x: -lb / 2, y: y - lh / 2, b: lb, h: lh });
    }
  }

  // Plassen som er igjen til tekst og symbol
  const kant = u.kant ? 3.4 : 0;
  let B = b - 2 * (kant + 4), H = h - 2 * (kant + 3.5);
  if (skruer.length) { if (hoy) H = Math.min(H, 2 * (dy - HODE - 2.5)); else B = Math.min(B, 2 * (dx - HODE - 2.5)); }
  if (u.form === 'pille') { if (hoy) H = Math.min(H, h - b * 0.55 - kant); else B = Math.min(B, b - h * 0.55 - kant); }
  if (u.form === 'oval') { B = Math.min(B, b * 0.76 - kant); H = Math.min(H, h * 0.7 - kant); }

  if (ring) { if (hoy) H = Math.min(H, 2 * (h / 2 - ringMidt - 4)); else B = Math.min(B, 2 * (b / 2 - ringMidt - 4)); }
  // Hjørnene av feltet må ligge innenfor kanten også når formen er rund
  const m = kant + 3, r0 = Math.min(b, h) / 2, inne = () => {
    const x = B / 2, y = H / 2;
    if (u.form === 'oval') return (x / (b / 2 - m)) ** 2 + (y / (h / 2 - m)) ** 2 <= 1;
    return u.form !== 'pille' || Math.hypot(Math.max(0, x - (b / 2 - r0)), Math.max(0, y - (h / 2 - r0))) <= r0 - m;
  };
  while (!inne() && B > 5) { B *= 0.98; H *= 0.98; }

  const relieff: P[][] = [];
  let bilde: P[][] = [], aks: P[][] = [];
  if (u.symbol.startsWith('kunst-')) { const k = (kunst as unknown as Record<string, { p: P[][]; a: P[][] }>)[u.symbol.slice(6)]; bilde = k?.p ?? []; aks = k?.a ?? []; }
  else if (u.symbol === 'eget') bilde = (u.bilde ?? []).map((k) => k.reduce<P[]>((r, x, i) => (i % 2 ? r : [...r, [x, k[i + 1]] as P]), []));
  else if (u.symbol) bilde = ((symboler as unknown as Record<string, { p: P[][] }>)[u.symbol]?.p ?? []);

  let tekstB = B, tekstH = H, tekstX = 0, tekstY = 0;
  // Motiv og aksent flyttes sammen, og skilles igjen etterpå
  const n = bilde.length; bilde = [...bilde, ...aks];
  const symbolStier: P[][][] = [];
  if (bilde.length) {
    if (!u.linjer.length) symbolStier.push(passInn(bilde, 0, 0, B, H).p);
    else if (u.plass === 'over' || u.plass === 'under') {
      const vekt = u.linjer.reduce((s, l) => s + STORRELSER[l.s], 0), sh = H * Math.max(0.36, Math.min(0.66, 0.74 - vekt * 0.11)), f = u.plass === 'over' ? -1 : 1, luft = Math.max(2.5, h * 0.035);
      const r = passInn(bilde, 0, 0, B, sh), topp = f * (H / 2 - r.h / 2);
      symbolStier.push(r.p.map((q) => q.map(([x, y]) => [x, y + topp] as P))); tekstH = H - r.h - luft; tekstY = -f * (H / 2 - tekstH / 2);
    } else {
      const maks = B * (u.plass === 'begge' ? 0.22 : 0.32), r = passInn(bilde, 0, 0, maks, H * 0.92), luft = Math.max(3, h * 0.07);
      const sider = u.plass === 'begge' ? [-1, 1] : u.plass === 'venstre' ? [-1] : [1];
      for (const s of sider) symbolStier.push(r.p.map((q) => q.map(([x, y]) => [x + s * (B / 2 - r.b / 2), y] as P)));
      tekstB = B - sider.length * (r.b + luft);
      tekstX = sider.length === 2 ? 0 : -sider[0] * ((r.b + luft) / 2);
    }
  }
  const aksentStier: any[] = [], eget = u.symbol === 'eget';
  for (const s of symbolStier) {
    // Eget bilde renses for detaljer som er for små. Partallsregelen gir hull der det skal være hull.
    const f = slaSammen(s.slice(0, n), eget), ren = aapne(f, eget ? MINSTE : 0.42), a = slaSammen(s.slice(n)), aRen = aapne(a, 0.42);
    if (areal(ren) + areal(aRen) < (areal(f) + areal(a)) * (eget ? 0.55 : 0.86) || areal(ren) < 4) feil ||= eget ? 'Bildet har for tynne streker til å printes i denne størrelsen. Gjør streken tykkere, eller velg et større skilt.' : 'Motivet får for små detaljer i denne størrelsen. Velg et større skilt, en annen plassering eller et enklere symbol.';
    // Har aksenten samme farge som teksten, blir den en del av den
    if (u.aksent === u.farge) relieff.push(...aRen.map(ut)); else aksentStier.push(...aRen);
    relieff.push(...ren.map(ut));
  }

  if (u.linjer.length) {
    const alle: P[][] = []; let y = 0;
    u.linjer.forEach((l, i) => {
      const s = STORRELSER[l.s]; let x = 0; const rad: P[][] = [];
      if (i) y += 1180 * Math.max(s, (s + STORRELSER[u.linjer[i - 1].s]) / 2);
      const t = [...l.t];
      t.forEach((c, j) => {
        const g = skrift.tegn[c];
        if (!g) { feil ||= `Skriften ${u.skrift} mangler tegnet «${c}». Velg en annen skrift.`; return; }
        for (const p of g.p) rad.push(p.map(([a, d]) => [(a + x) * s, d * s + y] as P));
        x += g.b + (skrift.knip[c + t[j + 1]] ?? 0);
      });
      if (rad.length) { const k = boks(rad), m = (k.x0 + k.x1) / 2; alle.push(...rad.map((p) => p.map(([a, d]) => [a - m, d] as P))); }
    });
    if (alle.length) {
      const r = passInn(alle, tekstX, tekstY, tekstB, tekstH, (h * 0.5) / 700);
      const f = slaSammen(r.p), minste = Math.min(...u.linjer.map((l) => STORRELSER[l.s])) * r.s * 700;
      // Bokstavhøyde og strektykkelse må tåle en 0,4 mm dyse
      if (minste < 4.5 || areal(aapne(f, MINSTE)) < areal(f) * 0.9) feil ||= `Teksten blir for liten til å printes tydelig (${minste.toFixed(1).replace('.', ',')} mm høye bokstaver). Bruk færre tegn, større linje eller et større skilt.`;
      relieff.push(...f.map(ut));
    }
  }
  if (u.kant) relieff.push(omriss(b, h, u.form, 1.6), [...omriss(b, h, u.form, 3.2)].reverse());

  // Alt av én farge blir én ren form uten overlapp
  const aksent = aksentStier.length ? tilFlater(aksentStier) : [];
  return { b, h, plate, skruer, lommer, relieff: tilFlater(relieff.map(inn), aksentStier.length ? flytt(aksentStier, 0.05) : []), aksent, innfelt: u.stil === 'innfelt', feil, ...(ring && { ring }), bak: u.tosidig };
}

export const lastSkrift = (navn: Utforming['skrift']): Promise<Skrift> =>
  ({ moderne: () => import('./skrift-moderne.json'), klassisk: () => import('./skrift-klassisk.json'), rund: () => import('./skrift-rund.json'), skraskrift: () => import('./skrift-skraskrift.json') })[navn]().then((m) => m.default as unknown as Skrift);
