// Lange skilt printes i to deler. En kile skyves ned i et spor på baksiden, griper bak en rygg i hver del og trekker delene sammen. Trenger ikke lim.
import { inn, tilFlater, type Flate, type P, type Skilt } from './geometri';

export type P3 = [number, number, number];
/** En plan flate i rommet, med retningen den vender */
export interface Flate3 { p: P3[]; n: P3 }
/** Mål i mm. z er 0 på baksiden.
 *  Ryggen ved skjøten er smalest øverst og sporet bredest øverst, så kilen går lett inn og strammer på slutten.
 *  Ytterveggene heller innover mot baksiden, så kilen ikke kan falle ut. Alt kan printes uten støtte. */
const K = { dyp: 3.4, rygg: 1.8, helling: 2, ryggOppe: 8, ryggNede: 11, ytreOppe: 28, ytreNede: 25, bunn: 8 };
/** Luft mellom kile og spor: mot ryggen, mot ytterveggen og i høyden. Kilen er kortere enn sporet, så den kan gå lenger inn og stramme. */
const LUFT = { rygg: 0.05, ytre: 0.15, z: 0.15, bak: 0.2, oppe: 2, nede: 3 };
const mal = (h: number, y: number) => { const t = (y + h / 2) / (h - K.bunn); return { r: K.ryggOppe + (K.ryggNede - K.ryggOppe) * t, w: K.ytreOppe + (K.ytreNede - K.ytreOppe) * t }; };

/** Kilen, liggende slik den printes: med baksiden ned */
export function kile(h: number): Flate3[] {
  const snitt = (y: number): P3[] => {
    const { r, w } = mal(h, y), x = (z: number) => w + (K.helling * z) / K.dyp - LUFT.ytre, z0 = LUFT.bak, z1 = K.dyp - LUFT.z, zr = K.rygg - LUFT.z, i = r + LUFT.rygg;
    return ([[x(z0), z0], [x(z1), z1], [i, z1], [i, zr], [-i, zr], [-i, z1], [-x(z1), z1], [-x(z0), z0]] as P[]).map(([a, z]) => [a, y, z - z0]);
  };
  const a = snitt(-h / 2 + LUFT.oppe), b = snitt(h / 2 - K.bunn - LUFT.nede), n: P3[] = [[1, 0, -0.5], [0, 0, 1], [-1, 0, 0], [0, 0, 1], [1, 0, 0], [0, 0, 1], [-1, 0, -0.5], [0, 0, -1]];
  return [{ p: a, n: [0, -1, 0] }, { p: b, n: [0, 1, 0] }, ...a.map((p, i) => ({ p: [p, a[(i + 1) % 8], b[(i + 1) % 8], b[i]], n: n[i] }))];
}
const stier = (f: Flate[]) => f.flatMap((x) => [inn(x.ytre), ...x.hull.map(inn)]), rund = (p: P): P => [Math.round(p[0] * 1000) / 1000, Math.round(p[1] * 1000) / 1000];

/** Venstre og høyre halvdel, hver med midten i 0 */
export function delITo(s: Skilt): [Skilt, Skilt] {
  const B = s.b, H = s.h, T = s.tykk!, topp = -H / 2, stopp = H / 2 - K.bunn, o = mal(H, topp), u = mal(H, stopp);
  return ([-1, 1] as const).map((side) => {
    const bort = (luft: number): any[] => { const a = -side * B, b = side * luft; return [inn([[Math.min(a, b), -H], [Math.max(a, b), -H], [Math.max(a, b), H], [Math.min(a, b), H]])]; };
    const dx = -side * (B / 4), flytt = (p: P[]) => p.map(([x, y]) => rund([x + dx, y])), flater = (f: Flate[]) => (f.length ? tilFlater(stier(f), bort(0.04)).map((x) => ({ ytre: flytt(x.ytre), hull: x.hull.map(flytt) })) : []);
    // Omrisset går fra toppen av skjøten, langs toppen og rundt til bunnen av skjøten
    let hel = tilFlater([inn(s.plate)], bort(0))[0].ytre.map(rund); const er = (p: P, y: number) => Math.abs(p[0]) < 0.002 && Math.abs(p[1] - y) < 0.002, i = hel.findIndex((p) => er(p, topp));
    hel = [...hel.slice(i), ...hel.slice(0, i)]; if (er(hel[1], H / 2)) hel = [hel[0], ...hel.slice(1).reverse()];
    const f = (x: number, y: number): P => rund([side * x + dx, y]), q = (x: number, y: number, z: number): P3 => [...f(x, y), z], h = K.helling, D = K.dyp, R = K.rygg;
    const hjorne = Math.abs(hel[1][0]), plate = flytt(hel), snitt = (m: typeof o, y: number): P3[] => [q(0, y, R), q(m.r, y, R), q(m.r, y, D), q(m.w + h, y, D), q(m.w, y, 0)];
    const vegger: Flate3[] = [
      { p: [q(0, topp, R), q(0, topp, T), q(0, H / 2, T), q(0, H / 2, 0), q(0, stopp, 0), q(0, stopp, R)], n: [-side, 0, 0] }, // selve skjøten
      { p: [...snitt(o, topp), q(hjorne, topp, 0), q(hjorne, topp, T), q(0, topp, T)], n: [0, -1, 0] }, // toppen av skiltet, der sporet er åpent
      { p: [q(0, stopp, 0), ...snitt(u, stopp)], n: [0, -1, 0] },
      { p: [q(0, topp, R), q(o.r, topp, R), q(u.r, stopp, R), q(0, stopp, R)], n: [0, 0, -1] },
      { p: [q(o.r, topp, R), q(o.r, topp, D), q(u.r, stopp, D), q(u.r, stopp, R)], n: [side, 0, 0] },
      { p: [q(o.r, topp, D), q(o.w + h, topp, D), q(u.w + h, stopp, D), q(u.r, stopp, D)], n: [0, 0, -1] },
      { p: [q(o.w, topp, 0), q(o.w + h, topp, D), q(u.w + h, stopp, D), q(u.w, stopp, 0)], n: [-side, 0, 0.5] },
    ];
    const med = ([x]: P) => Math.sign(x) === side;
    return {
      b: B / 2, h: H, tykk: T, innfelt: s.innfelt, feil: s.feil, plate,
      // Kantene fra siste til første og fra første til andre punkt har egne vegger
      spor: { nede: [f(o.w, topp), ...plate.slice(1), f(0, stopp), f(u.w, stopp)], vegger },
      skruer: flytt(s.skruer.filter(med)), hull: (s.hull ?? []).filter((x) => med(x[0])).map(flytt), lommer: s.lommer.filter((l) => med([l.x, 0])).map((l) => ({ ...l, x: l.x + dx })),
      relieff: flater(s.relieff), aksent: flater(s.aksent), tredje: flater(s.tredje ?? []),
    };
  }) as [Skilt, Skilt];
}
