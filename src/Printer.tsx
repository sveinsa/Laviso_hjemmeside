import { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import motiver from './bakgrunnsskilt.json';

type Punkt = [number, number];
/** skilt: farge på streken når den hører til et fareskilt. fyll: linjene som fylles når skiltet er ferdig. */
interface Strek { punkter: Punkt[]; niva: number; skilt?: string; fyll?: Punkt[][] }
const RUTE = 14, NIVAER = 11;

const farge = (n: number) => `rgba(${96 + 40 * n}, ${140 + 60 * n}, ${84 + 20 * n}, ${0.2 + 0.2 * n})`;
/** Lager et tilfeldig landskap og finner høydekurvene (marching squares), sortert lag for lag som i en ekte print. */
function lagKurver(b: number, h: number, fro: number): Strek[] {
  let s = fro;
  const tilf = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const topper = Array.from({ length: Math.max(4, Math.round((b * h) / 170000)) }, () => ({ x: tilf() * b, y: tilf() * h, r: 130 + tilf() * 230, a: 0.45 + tilf() * 0.75 }));
  const f1 = tilf() * 9, f2 = tilf() * 9;
  const nx = Math.ceil(b / RUTE) + 1, ny = Math.ceil(h / RUTE) + 1;
  const felt = new Float32Array(nx * ny);
  let maks = 0;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const x = i * RUTE, y = j * RUTE;
    let v = 0.07 * Math.sin(x / 61 + f1) * Math.cos(y / 53 + f2) + 0.04 * Math.sin((x + y) / 29 + f2);
    for (const t of topper) v += t.a * Math.exp(-((x - t.x) ** 2 + (y - t.y) ** 2) / (2 * (t.r * 0.62) ** 2));
    felt[j * nx + i] = v; maks = Math.max(maks, v);
  }
  const ut: Strek[] = [];
  for (let n = 1; n <= NIVAER; n++) {
    const g = (maks * n) / (NIVAER + 1);
    // Punktene nøkles på rutekanten de ligger på, så bitene kan settes sammen til hele linjer
    const pos = new Map<number, Punkt>(), nabo = new Map<number, number[]>();
    const kobl = (p: number, q: number) => { for (const [m, k] of [[p, q], [q, p]]) nabo.set(m, [...(nabo.get(m) ?? []), k]); };
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const o = j * nx + i, a = felt[o], c = felt[o + 1], d = felt[o + nx + 1], e = felt[o + nx];
      const k: number[] = [];
      const kryss = (v1: number, v2: number, id: number, x: number, y: number, dx: number, dy: number) => {
        if (v1 > g === v2 > g) return;
        const t = (g - v1) / (v2 - v1);
        pos.set(id, [(x + dx * t) * RUTE, (y + dy * t) * RUTE]); k.push(id);
      };
      kryss(a, c, o * 2, i, j, 1, 0); kryss(c, d, (o + 1) * 2 + 1, i + 1, j, 0, 1);
      kryss(e, d, (o + nx) * 2, i, j + 1, 1, 0); kryss(a, e, o * 2 + 1, i, j, 0, 1);
      if (k.length === 2) kobl(k[0], k[1]);
      else if (k.length === 4) { kobl(k[0], k[1]); kobl(k[2], k[3]); }
    }
    const brukt = new Set<number>();
    const folg = (start: number) => {
      const linje: Punkt[] = [];
      let na: number | undefined = start;
      while (na !== undefined && !brukt.has(na)) { brukt.add(na); linje.push(pos.get(na)!); na = nabo.get(na)!.find((x) => !brukt.has(x)); }
      if (linje.length > 6) {
        if (nabo.get(start)!.length === 2) linje.push(linje[0]);
        ut.push({ punkter: linje, niva: n / NIVAER });
      }
    };
    for (const [id, x] of nabo) if (x.length === 1 && !brukt.has(id)) folg(id);
    for (const id of nabo.keys()) if (!brukt.has(id)) folg(id);
  }
  return ut;
}

const ROD = 'rgba(226, 72, 58, 0.75)', LYS = 'rgba(236, 233, 224, 0.62)';
/** Et lite fareskilt som printes linje for linje: rammen først, så elgen eller syklisten */
function lagSkilt(x: number, y: number, b: number, nr = Math.floor(Math.random() * 2)): Strek[] {
  const m = Object.values(motiver)[nr] as Punkt[][], z = b / 1000, P = (p: Punkt): Punkt => [x + p[0] * z, y + p[1] * z];
  const ytre: Punkt[] = [];
  for (const [cx, cy, fra] of [[465, -35, -30], [-465, -35, 90], [0, -840, 210]]) for (let i = 0; i <= 6; i++) { const v = ((fra + i * 20) * Math.PI) / 180; ytre.push([cx + 35 * Math.cos(v), cy + 35 * Math.sin(v)]); }
  // Lange, rette linjer deles opp, så hodet beveger seg i jevn fart
  const tett = (l: Punkt[]) => l.flatMap((q, i) => { if (!i) return [q]; const p = l[i - 1], n = Math.max(1, Math.ceil((Math.hypot(q[0] - p[0], q[1] - p[1]) * z) / 5)); return Array.from({ length: n }, (_, j): Punkt => [p[0] + ((q[0] - p[0]) * (j + 1)) / n, p[1] + ((q[1] - p[1]) * (j + 1)) / n]); });
  const linjer = [[...ytre, ytre[0]], [[-343, -105], [343, -105], [0, -700], [-343, -105]] as Punkt[], ...m].map((l) => tett(l).map(P));
  return linjer.map((punkter, i) => ({ punkter, niva: 1, skilt: i < 2 ? ROD : LYS, ...(i === linjer.length - 1 && { fyll: linjer.slice(2) }) }));
}

type Flate = CanvasRenderingContext2D;
const fyllMotiv = (c: Flate, s: Strek) => { if (!s.fyll) return; c.fillStyle = 'rgba(236, 233, 224, 0.34)'; c.beginPath(); for (const l of s.fyll) { l.forEach((q, i) => (i ? c.lineTo(...q) : c.moveTo(...q))); c.closePath(); } c.fill('evenodd'); };
const tegnStreker = (c: Flate, streker: Strek[]) => { for (const s of streker) { c.strokeStyle = s.skilt ?? farge(s.niva); c.beginPath(); s.punkter.forEach((q, i) => (i ? c.lineTo(...q) : c.moveTo(...q))); c.stroke(); fyllMotiv(c, s); } };
/** Skinnen og skrivehodet, dempet så teksten foran er lett å lese */
function tegnHode(c: Flate, [x, y]: Punkt, b: number) {
  c.globalAlpha = 0.7;
  c.strokeStyle = 'rgba(255,255,255,0.07)'; c.lineWidth = 5; c.beginPath(); c.moveTo(0, y - 34); c.lineTo(b, y - 34); c.stroke();
  c.fillStyle = '#3a3e38'; c.beginPath(); c.roundRect(x - 17, y - 50, 34, 32, 5); c.fill();
  c.fillStyle = '#76b85a'; c.fillRect(x - 17, y - 40, 34, 3);
  c.fillStyle = '#c9a14a'; c.beginPath(); c.moveTo(x - 8, y - 18); c.lineTo(x + 8, y - 18); c.lineTo(x + 2, y - 2); c.lineTo(x - 2, y - 2); c.fill();
  c.globalAlpha = 1;
}

/** Samme grafikk som stillbilde, øverst i nettbutikken. Skiltene og skrivehodet står til høyre for teksten når det er plass. */
export function PrintStille() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const l = ref.current!; let sist = 0;
    const tegn = () => {
      const b = l.parentElement!.clientWidth, h = l.parentElement!.clientHeight, tetthet = Math.min(devicePixelRatio || 1, 2);
      if (b === sist) return; sist = b;
      l.width = b * tetthet; l.height = h * tetthet;
      const c = l.getContext('2d')!; c.scale(tetthet, tetthet); c.lineWidth = 1.6;
      const kurver = lagKurver(b, h, 4211), skilt = b >= 1000 ? [...lagSkilt(b * 0.72, 128, 104, 0), ...lagSkilt(b * 0.9, 134, 88, 1)] : [];
      tegnStreker(c, [...kurver, ...skilt]);
      if (b >= 1000) {
        // Hodet står på en ekte kurve mellom skiltene
        const mal: Punkt = [b * 0.81, 100], p = kurver.flatMap((k) => k.punkter).reduce((x, y) => (Math.hypot(y[0] - mal[0], y[1] - mal[1]) < Math.hypot(x[0] - mal[0], x[1] - mal[1]) ? y : x), [1e6, 1e6] as Punkt);
        tegnHode(c, p, b);
      }
    };
    const o = new ResizeObserver(tegn); o.observe(l.parentElement!); tegn();
    return () => o.disconnect();
  }, []);
  return <div className="absolute inset-x-0 top-0 h-[340px] overflow-hidden byggeplate [mask-image:linear-gradient(#000_55%,transparent)]" aria-hidden="true"><canvas ref={ref} className="block size-full" /></div>;
}

/** Bakgrunn til 3D-print: et skrivehode legger høydekurver på en byggeplate. Står stille når den ikke er synlig. */
export function Printer() {
  const ferdig = useRef<HTMLCanvasElement>(null);
  const aktiv = useRef<HTMLCanvasElement>(null);
  const [gar, setGar] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches);
  const garRef = useRef(gar);
  const start = useRef<() => void>(() => {});
  garRef.current = gar;
  useEffect(() => { start.current(); }, [gar]);

  useEffect(() => {
    const c1 = ferdig.current!, c2 = aktiv.current!;
    const lag = c1.getContext('2d')!, topp = c2.getContext('2d')!;
    let b = 0, h = 0, ramme = 0, synlig = false, fro = 4211;
    let kurver: Strek[] = [], k = 0, p = 0, vent = 0;
    let hode: Punkt = [0, 0];
    let varm: { fra: Punkt; til: Punkt; alder: number }[] = [];

    const strek = (c: CanvasRenderingContext2D, fra: Punkt, til: Punkt) => { c.beginPath(); c.moveTo(...fra); c.lineTo(...til); c.stroke(); };

    /** Finner en ledig plass som ikke ligger bak tekst eller bilder. Er det for trangt, blir det ikke noe skilt. */
    const plass = (): [number, number, number] | undefined => {
      const del = c1.closest('section')!, o = del.getBoundingClientRect();
      const opptatt = [...del.querySelectorAll('img, h2, h3, p, li, a, button')].map((e) => e.getBoundingClientRect()).map((r) => [r.left - o.left - 10, r.top - o.top - 10, r.right - o.left + 10, r.bottom - o.top + 10]);
      for (let n = 0; n < 160; n++) {
        const s = (n < 80 ? 120 : 78) + Math.random() * 30, x = s / 2 + 8 + Math.random() * (b - s - 16), y = s + Math.random() * (h - s - 16);
        if (!opptatt.some(([l, t, r, u]) => x + s / 2 > l && x - s / 2 < r && y > t && y - s * 0.88 < u)) return [x, y, s];
      }
    };
    /** Innimellom, helt tilfeldig, printes et fareskilt mellom kurvene */
    const strooSkilt = () => {
      const brukt: [number, number, number][] = [];
      for (let i = 2 + Math.floor(Math.random() * 5); i < kurver.length && brukt.length < 4; i += 9 + Math.floor(Math.random() * 16)) {
        const s = plass();
        if (!s || brukt.some((q) => Math.hypot(q[0] - s[0], q[1] - s[1]) < 190)) continue;
        const skilt = lagSkilt(...s); kurver.splice(i, 0, ...skilt); i += skilt.length; brukt.push(s);
      }
    };
    const fyll = (s: Strek) => fyllMotiv(lag, s);

    const nyPlate = () => {
      lag.clearRect(0, 0, b, h);
      c1.style.opacity = '1';
      kurver = lagKurver(b, h, fro); k = p = vent = 0; varm = []; strooSkilt();
      if (kurver[0]) hode = kurver[0].punkter[0];
    };
    const tegnAlt = () => {
      tegnStreker(lag, kurver);
      k = kurver.length; topp.clearRect(0, 0, b, h);
    };

    const bilde = () => {
      ramme = 0;
      if (!synlig || !garRef.current) return;
      if (k < kurver.length) {
        for (let n = 0; n < (b < 800 ? 2 : 3) && k < kurver.length; n++) {
          const s = kurver[k], mal = s.punkter[p];
          const avstand = Math.hypot(mal[0] - hode[0], mal[1] - hode[1]);
          if (p === 0 && avstand > 14) { // flytter seg uten å printe
            const d = Math.min(1, 14 / avstand);
            hode = [hode[0] + (mal[0] - hode[0]) * d, hode[1] + (mal[1] - hode[1]) * d];
            continue;
          }
          if (p > 0) { lag.strokeStyle = s.skilt ?? farge(s.niva); strek(lag, hode, mal); varm.push({ fra: hode, til: mal, alder: 0 }); }
          hode = mal;
          if (++p >= s.punkter.length) { fyll(s); k++; p = 0; }
        }
      } else if (++vent === 700) c1.style.opacity = '0';
      else if (vent > 800) { fro += 977; nyPlate(); }

      topp.clearRect(0, 0, b, h);
      varm = varm.filter((v) => ++v.alder < 55);
      for (const v of varm) { const t = 1 - v.alder / 55; topp.strokeStyle = `rgba(255, ${120 + 90 * (1 - t)}, ${60 + 30 * (1 - t)}, ${0.65 * t})`; topp.lineWidth = 1.5 + t; strek(topp, v.fra, v.til); }
      if (k < kurver.length) {
        tegnHode(topp, hode, b);
      }
      topp.globalAlpha = 1;
      ramme = requestAnimationFrame(bilde);
    };
    const kjor = () => { if (!ramme && synlig && garRef.current) ramme = requestAnimationFrame(bilde); };
    start.current = kjor;

    const tilpass = () => {
      const r = c1.parentElement!.getBoundingClientRect();
      if (Math.abs(r.width - b) < 2 && Math.abs(r.height - h) < 60) return;
      b = r.width; h = r.height;
      const tetthet = Math.min(devicePixelRatio || 1, 1.5);
      for (const [c, x] of [[c1, lag], [c2, topp]] as const) { c.width = b * tetthet; c.height = h * tetthet; c.style.width = `${b}px`; c.style.height = `${h}px`; x.scale(tetthet, tetthet); x.lineCap = 'round'; }
      lag.lineWidth = 1.6; lag.lineCap = 'butt';
      nyPlate();
      if (!garRef.current) tegnAlt();
    };
    const storrelse = new ResizeObserver(tilpass);
    storrelse.observe(c1.parentElement!);
    const syn = new IntersectionObserver(([e]) => { synlig = e.isIntersecting; kjor(); });
    syn.observe(c1);
    tilpass();
    return () => { cancelAnimationFrame(ramme); storrelse.disconnect(); syn.disconnect(); };
  }, []);

  return (
    <>
      <div className="absolute inset-0 overflow-hidden byggeplate" aria-hidden="true">
        <canvas ref={ferdig} className="absolute left-0 top-0 transition-opacity duration-1000" />
        <canvas ref={aktiv} className="absolute left-0 top-0" />
      </div>
      <button onClick={() => setGar(!gar)} aria-label={gar ? 'Stopp animasjonen' : 'Start animasjonen'} title={gar ? 'Stopp animasjonen' : 'Start animasjonen'} className="absolute right-3 top-3 z-10 grid size-10 place-items-center rounded-full bg-black/60 text-tekst hover:text-white cursor-pointer">
        {gar ? <Pause size={15} /> : <Play size={15} />}
      </button>
    </>
  );
}
