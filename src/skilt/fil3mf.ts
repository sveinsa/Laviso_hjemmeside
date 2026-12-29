// Lager en 3MF-fil med to deler: platen (filament 1) og tekst, symbol og kant (filament 2).
import earcut from 'earcut';
import { strToU8, zipSync } from 'fflate';
import { ellipse, HODE, LOMME, RELIEFF, SKRUE, TYKKELSE, type Flate, type P, type Skilt } from './geometri';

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
  /** Vegg mellom to like lange kanter. utover: normalen peker bort fra midten av kanten. */
  vegg(nede: P[], z0: number, oppe: P[], z1: number, utover: boolean) {
    let ar = 0; nede.forEach(([x, y], i) => { const q = nede[(i + 1) % nede.length]; ar += x * -q[1] - q[0] * -y; });
    const rett = ar > 0 === utover;
    nede.forEach((_, i) => {
      const j = (i + 1) % nede.length;
      const [a, b, c, d] = [this.punkt(...nede[i], z0), this.punkt(...nede[j], z0), this.punkt(...oppe[j], z1), this.punkt(...oppe[i], z1)];
      if (rett) { this.tri(a, b, c); this.tri(a, c, d); } else { this.tri(a, c, b); this.tri(a, d, c); }
    });
  }
  xml(id: number, navn: string) {
    return `<object id="${id}" type="model" name="${navn}"><mesh><vertices>${this.v.map(([x, y, z]) => `<vertex x="${x}" y="${y}" z="${z}"/>`).join('')}</vertices><triangles>${this.t.map(([a, b, c]) => `<triangle v1="${a}" v2="${b}" v3="${c}"/>`).join('')}</triangles></mesh></object>`;
  }
}

export function lagNett(s: Skilt) {
  const plate = new Nett(), tekst = new Nett();
  const ring = (r: number) => s.skruer.map(([x, y]) => ellipse(x, y, r, r, 40));
  const smaa = ring(SKRUE), store = ring(HODE), knekk = TYKKELSE - (HODE - SKRUE); // 45 graders forsenkning
  const lommer = s.lommer.map((l): P[] => [[l.x, l.y], [l.x + l.b, l.y], [l.x + l.b, l.y + l.h], [l.x, l.y + l.h]]);
  plate.lokk({ ytre: s.plate, hull: [...smaa, ...lommer] }, 0, false);
  plate.lokk({ ytre: s.plate, hull: store }, TYKKELSE, true);
  plate.vegg(s.plate, 0, s.plate, TYKKELSE, true);
  smaa.forEach((r, i) => { plate.vegg(r, 0, r, knekk, false); plate.vegg(r, knekk, store[i], TYKKELSE, false); });
  for (const l of lommer) { plate.vegg(l, 0, l, LOMME, false); plate.lokk({ ytre: l, hull: [] }, LOMME, false); }
  // Noen bokstaver har kanter på nøyaktig samme linje, og da kan trekantene bomme på hverandre. En forskyvning på 2 tusendels mm løser det.
  let nr = 0;
  const rist = (p: P[]) => p.map(([x, y]) => { nr++; return [x + 0.002 * Math.sin(nr * 12.9898), y + 0.002 * Math.sin(nr * 78.233)] as P; });
  for (const flate of s.relieff) {
    const f = { ytre: rist(flate.ytre), hull: flate.hull.map(rist) };
    tekst.lokk(f, TYKKELSE, false); tekst.lokk(f, TYKKELSE + RELIEFF, true);
    tekst.vegg(f.ytre, TYKKELSE, f.ytre, TYKKELSE + RELIEFF, true);
    for (const h of f.hull) tekst.vegg(h, TYKKELSE, h, TYKKELSE + RELIEFF, false);
  }
  return { plate, tekst };
}

const trygg = (s: string) => s.replace(/[<>&"']/g, '');
export function lag3mf(s: Skilt, farger: { bunn: string; farge: string }): Uint8Array {
  const { plate, tekst } = lagNett(s), n1 = trygg(`Plate, ${farger.bunn}`), n2 = trygg(`Tekst, ${farger.farge}`);
  const hode = '<?xml version="1.0" encoding="UTF-8"?>\n';
  const del = (id: number, navn: string, f: number) => `<part id="${id}" subtype="normal_part"><metadata key="name" value="${navn}"/><metadata key="extruder" value="${f}"/></part>`;
  const filer = {
    '[Content_Types].xml': `${hode}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>`,
    '_rels/.rels': `${hode}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>`,
    // Midt på en byggeplate på 256 × 256 mm
    '3D/3dmodel.model': `${hode}<model unit="millimeter" xml:lang="nb-NO" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><metadata name="Title">Navneskilt</metadata><metadata name="Designer">Sæterbø Foto &amp; Print, laviso.no</metadata><resources>${plate.xml(1, n1)}${tekst.xml(2, n2)}<object id="3" type="model" name="Navneskilt"><components><component objectid="1"/><component objectid="2"/></components></object></resources><build><item objectid="3" transform="1 0 0 0 1 0 0 0 1 128 128 0"/></build></model>`,
    'Metadata/model_settings.config': `${hode}<config><object id="3"><metadata key="name" value="Navneskilt"/><metadata key="extruder" value="1"/>${del(1, n1, 1)}${del(2, n2, 2)}</object></config>`,
  };
  return zipSync(Object.fromEntries(Object.entries(filer).map(([k, v]) => [k, strToU8(v)])), { level: 6 });
}
