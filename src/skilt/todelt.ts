// Lange skilt printes i to deler. En låseplate med hoder i begge ender limes inn i et spor på baksiden, og holder delene sammen.
import { inn, tilFlater, type Flate, type P, type Skilt } from './geometri';

/** Mål i mm. Halsen er smalere enn hodene, så delene ikke kan dras fra hverandre. */
export const LAAS = { hals: 20, hode: 34, fra: 24, til: 44, dyp: 2.6, luft: 0.12, tykk: 2.4 };
const { hals, hode, fra, til } = LAAS;
const PLATE: P[] = [[fra, -hals], [fra, -hode], [til, -hode], [til, hode], [fra, hode], [fra, hals]];
/** Låseplaten, litt mindre enn sporet på alle kanter */
export const laaseplate = (): P[] => {
  const l = LAAS.luft, h: P[] = [[fra + l, -hals + l], [fra + l, -hode + l], [til - l, -hode + l], [til - l, hode - l], [fra + l, hode - l], [fra + l, hals - l]];
  return [...h, ...h.map(([x, y]) => [-x, -y] as P)];
};
const stier = (f: Flate[]) => f.flatMap((x) => [inn(x.ytre), ...x.hull.map(inn)]);

/** Venstre og høyre halvdel, hver med midten i 0 */
export function delITo(s: Skilt): [Skilt, Skilt] {
  const B = s.b, H = s.h;
  return ([-1, 1] as const).map((side) => {
    const bort = (luft: number): any[] => { const a = -side * B, b = side * luft; return [inn([[Math.min(a, b), -H], [Math.max(a, b), -H], [Math.max(a, b), H], [Math.min(a, b), H]])]; };
    const dx = -side * (B / 4), flytt = (p: P[]) => p.map(([x, y]) => [x + dx, y] as P), flater = (f: Flate[]) => (f.length ? tilFlater(stier(f), bort(0.04)).map((x) => ({ ytre: flytt(x.ytre), hull: x.hull.map(flytt) })) : []);
    // Omrisset begynner på skjøten, så sporet kan settes inn der
    const hel = tilFlater([inn(s.plate)], bort(0))[0].ytre, paa = (p: P) => Math.abs(p[0]) < 0.002, i = hel.findIndex((p, n) => paa(p) && paa(hel[(n + 1) % hel.length]));
    const [a, b] = [hel[i], hel[(i + 1) % hel.length]], rest = Array.from({ length: hel.length - 2 }, (_, n) => hel[(i + 2 + n) % hel.length]), ned = b[1] > a[1];
    const munn: P[] = ned ? [[0, -hals], [0, hals]] : [[0, hals], [0, -hals]], inne = PLATE.map(([x, y]) => [side * x, y] as P), spor = ned ? inne : [...inne].reverse(), null0 = ([, y]: P): P => [0, y];
    const A = null0(a), C = null0(b), med = ([x]: P) => Math.sign(x) === side;
    return {
      b: B / 2, h: H, tykk: s.tykk, innfelt: s.innfelt, feil: s.feil,
      plate: flytt([A, ...munn, C, ...rest]), spor: { dyp: LAAS.dyp, nede: flytt([A, munn[0], ...spor, munn[1], C, ...rest]), tak: flytt([munn[0], ...spor, munn[1]]) },
      skruer: flytt(s.skruer.filter(med)), hull: (s.hull ?? []).filter((h) => med(h[0])).map(flytt), lommer: s.lommer.filter((l) => med([l.x, 0])).map((l) => ({ ...l, x: l.x + dx })),
      relieff: flater(s.relieff), aksent: flater(s.aksent), tredje: flater(s.tredje ?? []),
    };
  }) as [Skilt, Skilt];
}
