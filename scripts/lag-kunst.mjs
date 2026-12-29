// Egne motiver til navneskiltene, tegnet i kode. Skriver src/skilt/kunst.json.
// Hvert motiv har en hoveddel og en aksent som kan få sin egen farge. Kjør: node scripts/lag-kunst.mjs
import { writeFileSync } from 'node:fs';
import ClipperLib from 'clipper-lib';
import svgpath from 'svgpath';
const S = 100, CT = ClipperLib.ClipType, NZ = ClipperLib.PolyFillType.pftNonZero;
const inn = (p) => p.map(([X, Y]) => ({ X: Math.round(X * S), Y: Math.round(Y * S) }));
const klipp = (a, b, t) => { const c = new ClipperLib.Clipper(), r = []; c.AddPaths(a, 0, true); if (b.length) c.AddPaths(b, 1, true); c.Execute(t, r, NZ, NZ); return r; };
const pluss = (...f) => klipp(f.flat(), [], CT.ctUnion), minus = (a, ...b) => klipp(a, pluss(...b), CT.ctDifference), felles = (a, b) => klipp(a, b, CT.ctIntersection);
const { cos, sin, PI } = Math;
const poly = (...p) => pluss([inn(p)].map((q) => (ClipperLib.Clipper.Orientation(q) ? q : q.reverse())));
const ell = (x, y, rx, ry = rx, v = 0) => poly(...Array.from({ length: 56 }, (_, i) => { const t = (i / 56) * 2 * PI, a = rx * cos(t), b = ry * sin(t), r = (v * PI) / 180; return [x + a * cos(r) - b * sin(r), y + a * sin(r) + b * cos(r)]; }));
const rute = (x, y, b, h) => poly([x, y], [x + b, y], [x + b, y + h], [x, y + h]);
function linjer(d) { // SVG-sti til punktlister
  const ut = []; let p = [];
  svgpath(d).abs().unarc().unshort().iterate((s, _i, x, y) => {
    const [t, ...a] = s;
    if (t === 'M') { if (p.length > 1) ut.push(p); p = [[a[0], a[1]]]; }
    else if (t === 'L') p.push([a[0], a[1]]); else if (t === 'H') p.push([a[0], y]); else if (t === 'V') p.push([x, a[0]]);
    else if (t === 'C' || t === 'Q') for (let i = 1; i <= 14; i++) { const k = i / 14, u = 1 - k; p.push(t === 'C' ? [0, 1].map((n) => u ** 3 * [x, y][n] + 3 * u * u * k * a[n] + 3 * u * k * k * a[2 + n] + k ** 3 * a[4 + n]) : [0, 1].map((n) => u * u * [x, y][n] + 2 * u * k * a[n] + k * k * a[2 + n])); }
  });
  if (p.length > 1) ut.push(p); return ut;
}
const fyll = (d) => pluss(...linjer(d).map((p) => poly(...p)));
const strek = (d, b, spiss = false) => { const o = new ClipperLib.ClipperOffset(2, 0.15 * S), r = []; o.AddPaths((typeof d === 'string' ? linjer(d) : d).map(inn), spiss ? 2 : 1, 1); o.Execute(r, (b / 2) * S); return r; };
const flytt = (f, dx, dy, k = 1, v = 0, sp = false) => { const r = (v * PI) / 180; const n = f.map((p) => p.map(({ X, Y }) => { const x = (sp ? -X : X) * k, y = Y * k; return { X: Math.round(x * cos(r) - y * sin(r) + dx * S), Y: Math.round(x * sin(r) + y * cos(r) + dy * S) }; })); return sp ? n.map((p) => p.reverse()) : n; };
const speil = (f, x) => pluss(f, flytt(f, 2 * x, 0, 1, 0, true));
const ror = (f, cx, cy, v) => { const r = (v * PI) / 180; return f.map((p) => p.map(({ X, Y }) => ({ X: Math.round(cx * S + (X - cx * S) * cos(r) - (Y - cy * S) * sin(r)), Y: Math.round(cy * S + (X - cx * S) * sin(r) + (Y - cy * S) * cos(r)) }))); };
// Byggeklosser
const gran = (x, y, h, lag = 5) => { let f = rute(x - h * 0.035, y - h * 0.12, h * 0.07, h * 0.12); for (let i = 0; i < lag; i++) { const t = i / lag, top = y - h + t * h * 0.72, b = h * (0.1 + 0.2 * ((i + 1) / lag)), hh = h * 0.3; f = pluss(f, fyll(`M${x} ${top} Q${x + b * 0.35} ${top + hh * 0.7} ${x + b} ${top + hh} Q${x} ${top + hh * 0.82} ${x - b} ${top + hh} Q${x - b * 0.35} ${top + hh * 0.7} ${x} ${top}Z`)); } return f; };
const sky = (x, y, k) => flytt(fyll('M0 0 C-22 0 -22 -26 -2 -27 C2 -50 36 -54 44 -32 C60 -44 82 -30 76 -14 C92 -12 90 0 78 0Z'), x, y, k);
const skykant = (x, y, k) => { const f = sky(x, y, k); return minus(f, (() => { const o = new ClipperLib.ClipperOffset(2, 0.15 * S), r = []; o.AddPaths(f, 1, 4); o.Execute(r, -9 * S); return r; })()); };
const blad = (l, b) => fyll(`M0 0 C${l * 0.25} ${-b} ${l * 0.7} ${-b} ${l} 0 C${l * 0.7} ${b} ${l * 0.25} ${b} 0 0Z`);
const bladMedNerve = (l, b, n) => minus(blad(l, b), strek(`M${l * 0.12} 0 L${l * 0.78} 0`, n));
const stjerne = (x, y, r) => poly(...Array.from({ length: 8 }, (_, i) => { const q = i % 2 ? r * 0.36 : r, v = (i * PI) / 4; return [x + q * sin(v), y - q * cos(v)]; }));
const fugl = fyll('M0 0 C10 -16 26 -18 38 -4 C50 -18 66 -16 76 0 C62 -8 50 -6 38 8 C26 -6 14 -8 0 0Z');
const stralesol = (x, y, r, n, l, b) => { let f = ell(x, y, r); for (let i = 0; i < n; i++) f = pluss(f, ror(poly([x - b, y - r - b * 1.7], [x + b, y - r - b * 1.7], [x, y - r - b * 1.7 - (i % 2 ? l * 0.62 : l)]), x, y, (i * 360) / n)); return f; };

const K = {};
{ // Fjell med sol og skyer
  const f1 = fyll('M20 330 L150 150 L182 188 L268 60 L352 176 L392 132 L520 330Z'), f2 = fyll('M300 330 L430 178 L470 222 L520 168 L640 330Z');
  const sno1 = fyll('M268 60 L352 176 L330 166 L316 190 L292 158 L272 186 L252 150 L232 160 L214 142Z'), sno2 = fyll('M150 150 L182 188 L166 206 L150 188 L134 208 L122 190Z'), sno3 = fyll('M520 168 L572 238 L548 226 L532 246 L514 220 L498 236 L488 204Z');
  const skraa = strek('M268 196 L238 262 M286 214 L262 284 M310 214 L300 262 M150 222 L118 286 M170 226 L150 300 M340 206 L352 270 M372 190 L392 262', 9);
  const f2b = minus(f2, pluss(f1, strek('M352 176 L392 132 L520 330', 14)), strek('M528 262 L548 306 M560 256 L588 306 M492 254 L500 292', 9), strek('M572 238 L548 226 L532 246 L514 220 L498 236 L488 204', 10));
  let m = pluss(minus(f1, strek('M352 176 L330 166 L316 190 L292 158 L272 186 L252 150 L232 160 L214 142', 9), strek('M182 188 L166 206 L150 188 L134 208 L122 190', 9), skraa), f2b);
  m = minus(m, strek('M352 176 L330 166 L316 190 L292 158 L272 186 L252 150 L232 160 L214 142 M182 188 L166 206 L150 188 L134 208 L122 190', 10));
  const sol = stralesol(446, 78, 34, 16, 26, 6);
  m = pluss(m, skykant(66, 90, 1.1), skykant(546, 132, 0.95), flytt(fugl, 326, 36, 0.72), flytt(fugl, 196, 40, 0.6), strek('M20 344 L640 344', 10));
  K.fjellsol = ['Fjell og sol', m, sol];
}
{ // Fjord med måne
  const f = pluss(fyll('M0 210 L92 92 L128 132 L196 40 L268 146 L300 118 L356 210Z')), h = fyll('M330 210 L412 108 L448 150 L508 70 L600 210Z');
  let m = pluss(minus(f, strek('M196 78 L178 130 L196 160 L180 210 M214 96 L238 150 L230 210 M92 122 L76 160 L88 210 M118 142 L130 176 M286 152 L292 210', 9)), minus(h, strek('M300 118 L356 210', 16), strek('M508 104 L496 146 L512 176 L502 210 M528 124 L552 176 M412 136 L396 176 M440 162 L446 210', 9)));
  for (const [y, a] of [[226, [[0, 180], [204, 330], [352, 600]]], [246, [[40, 130], [156, 298], [322, 420], [446, 570]]], [266, [[90, 240], [268, 380], [408, 520]]], [286, [[150, 220], [246, 356], [382, 460]]]]) for (const [x0, x1] of a) m = pluss(m, strek([[[x0 + 6, y], [x1 - 6, y]]], 10));
  const bat = pluss(fyll('M268 330 L352 330 L338 352 L284 352Z'), rute(306, 262, 7, 66), fyll('M318 266 L318 322 L352 322 Q346 288 318 266Z'), fyll('M301 274 L301 322 L276 322 Q282 298 301 274Z'));
  const maane = minus(ell(360, 52, 34), ell(376, 42, 30));
  m = minus(m, rute(256, 220, 108, 140));
  K.fjord = ['Fjord', pluss(m, bat, strek('M206 366 L262 366 M284 370 L344 370 M366 366 L416 366', 9)), pluss(maane, stjerne(98, 34, 15), stjerne(446, 30, 13), stjerne(566, 60, 11))];
}
{ // Laftet hytte i skogen
  let m = fyll('M150 176 L292 84 L434 176 L420 194 L292 112 L164 194Z');
  const vegg = poly([186, 196], [292, 128], [398, 196], [398, 304], [186, 304]);
  let v = minus(vegg, strek('M186 222 L398 222 M186 246 L398 246 M186 270 L398 270 M202 200 L382 200', 7));
  const vindu = rute(212, 214, 58, 48), dor = rute(312, 222, 52, 82);
  v = pluss(minus(v, rute(202, 204, 78, 68), rute(302, 212, 72, 96)), minus(rute(206, 208, 70, 60), rute(214, 216, 54, 44)), minus(rute(306, 216, 64, 88), rute(315, 225, 46, 79)));
  m = pluss(m, v, rute(352, 78, 30, 50), rute(346, 70, 42, 13));
  const royk = strek('M367 58 C340 40 400 26 372 4 C360 -8 372 -22 392 -24', 10);
  m = pluss(m, gran(92, 304, 210, 6), gran(500, 304, 236, 6), minus(gran(30, 304, 140, 5), strek('M92 304 L92 100', 0.1)), gran(566, 304, 150, 5), royk, strek('M0 314 C120 300 220 326 330 312 C430 302 520 322 600 312', 12), strek('M60 336 C140 326 210 344 300 336 M352 336 C430 328 480 342 548 334', 9), fyll('M318 336 L358 336 L376 366 L300 366Z').length ? [] : []);
  const lys = pluss(minus(rute(219, 221, 44, 34), rute(238, 221, 7, 34), rute(219, 235, 44, 6)), ell(338, 262, 6));
  K.hytte = ['Hytte i skogen', m, pluss(lys, stjerne(150, 60, 14), stjerne(236, 24, 11), stjerne(452, 40, 12))];
}
{ // Rev, geometrisk
  const h = pluss(poly([200, 372], [76, 236], [54, 30], [150, 112], [200, 104]));
  let m = minus(h, poly([74, 62], [84, 146], [132, 118]), strek('M200 372 L200 90', 9), strek('M200 104 L200 226 M200 226 L92 196 M150 112 L200 226 M92 196 L146 262 L200 372 M146 262 L200 226', 8, true));
  m = minus(m, poly([92, 206], [146, 262], [196, 360], [80, 236]), poly([118, 214], [160, 222], [152, 234], [128, 230]));
  m = pluss(m, minus(poly([88, 238], [94, 216], [140, 264], [184, 338]), []));
  const nese = poly([178, 334], [222, 334], [206, 364], [194, 364]);
  m = minus(speil(m, 200), poly([168, 326], [232, 326], [210, 372], [190, 372]));
  const a = speil(poly([84, 84], [91, 134], [120, 116]), 200);
  K.rev = ['Rev', pluss(m, nese), a];
}
{ // Hund, portrett
  const oere = fyll('M118 92 C70 74 26 116 24 190 C22 246 44 290 74 292 C100 292 104 244 110 206 C114 172 122 140 146 112Z');
  const hode = fyll('M200 66 C164 62 128 82 116 124 C104 172 116 214 128 246 C138 286 164 318 200 318Z');
  let m = pluss(minus(oere, strek('M62 154 C52 190 54 228 66 256 M86 146 C76 178 78 208 84 234', 9)), minus(hode, strek(linjer('M118 92 C70 74 26 116 24 190 C22 246 44 290 74 292 C100 292 104 244 110 206 C114 172 122 140 146 112Z'), 11)));
  m = minus(m, fyll('M206 84 C188 96 182 128 184 164 C184 190 172 204 160 222 C148 244 152 278 172 296 C182 304 194 306 206 306Z'), ell(156, 164, 15, 17), strek('M130 134 C142 122 160 122 170 132', 9));
  m = pluss(m, ell(157, 166, 8.5, 10));
  m = speil(m, 200);
  m = pluss(m, fyll('M168 220 C168 206 184 202 200 202 C216 202 232 206 232 220 C232 238 212 250 200 252 C188 250 168 238 168 220Z'), strek('M200 248 L200 268 C196 282 178 284 170 274 M200 268 C204 282 222 284 230 274', 9));
  m = minus(m, ell(186, 214, 6, 4), []);
  const tunge = fyll('M184 290 C190 292 210 292 216 290 L216 306 C216 324 184 324 184 306Z');
  const bryst = minus(fyll('M134 318 C150 336 174 344 200 344 C226 344 250 336 266 318 C290 342 306 372 312 404 L88 404 C94 372 110 342 134 318Z'), strek('M126 344 C150 364 176 370 200 370 C224 370 250 364 274 344', 24));
  K.hund = ['Hund', pluss(minus(m, strek(linjer('M184 290 L216 290 L216 306 C216 324 184 324 184 306Z'), 8)), bryst), pluss(tunge, strek('M136 350 C158 364 180 369 200 369 C220 369 242 364 264 350', 9), ell(200, 384, 12))];
}
{ // Dachs på tur
  let m = fyll('M58 176 C40 150 24 120 8 108 C20 98 44 112 66 142 C92 126 140 122 210 126 C280 130 330 128 362 112 C368 82 386 58 418 52 C444 48 466 58 476 74 L522 92 C532 98 528 116 514 118 L470 122 C462 138 446 146 438 160 C430 190 420 206 404 218 L406 262 L424 270 L424 282 L380 282 L376 226 L356 224 L354 262 L370 270 L370 282 L328 282 L324 224 C260 226 190 224 142 216 L140 262 L156 270 L156 282 L112 282 L110 222 L98 214 L92 262 L108 270 L108 282 L62 282 L62 206 C58 196 56 186 58 176Z');
  const oere = fyll('M412 62 C388 72 376 108 382 146 C386 166 410 168 418 146 C426 120 434 92 428 70Z');
  m = minus(m, strek(linjer('M412 62 C388 72 376 108 382 146 C386 166 410 168 418 146 C426 120 434 92 428 70Z'), 9), ell(456, 82, 6.5), strek('M112 152 C180 144 250 150 318 146 M128 176 C190 170 250 174 306 170', 9), strek('M370 176 C388 190 412 192 434 178', 20));
  K.dachs = ['Dachs', pluss(m, strek('M0 296 L540 296', 9), ell(516, 92, 10, 8)), pluss(strek('M374 178 C390 189 410 191 430 180', 9), ell(404, 204, 8))];
}
{ // Katt foran månen
  const maane = ell(200, 176, 166);
  const katt = fyll('M150 392 C116 376 104 330 116 286 C124 250 146 226 152 196 C142 176 140 152 146 128 L150 78 L184 106 C194 103 206 103 216 106 L250 78 L254 128 C260 152 258 176 248 196 C254 226 276 250 284 286 C296 330 284 376 250 392Z');
  const hale = strek('M264 382 C330 392 350 340 322 306 C304 286 322 262 344 274', 20);
  const luft = strek([...linjer('M150 392 C116 376 104 330 116 286 C124 250 146 226 152 196 C142 176 140 152 146 128 L150 78 L184 106 C194 103 206 103 216 106 L250 78 L254 128 C260 152 258 176 248 196 C254 226 276 250 284 286 C296 330 284 376 250 392Z')], 20);
  let k = minus(katt, fyll('M160 100 L162 122 L176 113Z'), fyll('M240 100 L238 122 L224 113Z'), strek('M166 158 C172 148 186 150 188 160 M212 160 C214 150 228 148 234 158', 8), poly([192, 172], [208, 172], [200, 182]), strek('M160 176 L128 170 M160 184 L130 190 M240 176 L272 170 M240 184 L270 190', 6), strek('M200 262 C176 290 172 336 178 380 M200 262 C224 290 228 336 222 380 M146 300 C140 324 142 348 150 368 M254 300 C260 324 258 348 250 368', 9));
  K.katt = ['Katt og måne', pluss(k, hale, strek('M60 396 L372 396', 12)), pluss(minus(maane, katt, luft, strek('M264 382 C330 392 350 340 322 306 C304 286 322 262 344 274', 38), rute(0, 300, 400, 200), ell(116, 110, 15), ell(92, 158, 9), ell(300, 204, 13), ell(292, 92, 10)), stjerne(18, 60, 15), stjerne(388, 40, 18), stjerne(30, 280, 11))];
}
{ // Ugle på gren
  let kropp = fyll('M200 64 C262 62 306 110 306 196 C306 282 262 344 200 344 C138 344 94 282 94 196 C94 110 138 62 200 64Z');
  kropp = pluss(kropp, poly([112, 118], [96, 36], [172, 74]), poly([288, 118], [304, 36], [228, 74]));
  const oye = (x) => pluss(ell(x, 142, 45));
  let m = minus(kropp, oye(154), oye(246), poly([200, 154], [220, 178], [200, 206], [180, 178]));
  for (let r = 0; r < 4; r++) for (let i = -2; i <= 2; i++) { const x = 200 + i * 30 + (r % 2 ? 15 : 0), y = 222 + r * 27; if (Math.abs(x - 200) < 64 - r * 6) m = minus(m, strek(`M${x - 10} ${y} Q${x} ${y + 16} ${x + 10} ${y}`, 7)); }
  m = minus(m, strek('M126 206 C120 250 134 296 160 326 M274 206 C280 250 266 296 240 326', 9), strek('M110 196 C110 232 116 258 128 282 M290 196 C290 232 284 258 272 282', 8));
  const ring = (x) => pluss(minus(ell(x, 142, 36), ell(x, 142, 26)), minus(ell(x, 142, 16), ell(x + 5, 136, 5)));
  const gren = pluss(strek('M10 362 C90 348 260 372 392 346', 17), strek('M322 354 C340 330 356 322 374 316 M60 356 C46 338 36 330 20 326', 9));
  let bl = []; for (const [x, y, v] of [[374, 316, -30], [350, 330, -100], [20, 326, 215], [40, 338, 285], [388, 346, 10]]) bl = pluss(bl, flytt(bladMedNerve(42, 15, 5), x, y, 1, v));
  K.ugle = ['Ugle', pluss(minus(m, strek('M10 362 C90 348 260 372 392 346', 30)), ring(154), ring(246), gren, strek('M170 340 L170 372 M184 342 L184 374 M216 342 L216 374 M230 340 L230 372', 9)), pluss(poly([200, 163], [212, 178], [200, 196], [188, 178]), bl)];
}
{ // Elg i skogkanten
  const kropp = fyll('M150 156 C176 132 214 136 246 144 C286 150 330 146 352 160 C368 170 372 190 368 214 L372 262 L364 330 L346 330 L346 268 L334 232 C300 244 262 244 236 238 L232 270 L236 330 L218 330 L210 268 L200 330 L183 330 L186 262 L172 226 C158 210 150 196 142 186 C130 192 118 206 110 222 C104 234 86 236 78 226 C72 216 80 204 86 192 C92 176 96 160 104 148 C112 136 128 130 142 132 C146 140 148 148 150 156Z');
  const skjegg = fyll('M122 206 C118 222 120 236 128 248 C134 236 136 220 136 200Z');
  const horn = pluss(strek('M128 134 C124 112 112 96 92 90', 13), fyll('M112 98 C86 104 52 96 40 62 L56 72 L52 42 L70 64 L76 32 L90 62 L104 36 L108 70 C116 82 120 92 112 98Z'), strek('M138 134 C144 112 158 98 178 94', 13), fyll('M160 100 C184 108 222 100 236 68 L220 76 L226 46 L206 68 L202 36 L186 64 L174 40 L168 72 C158 84 154 94 160 100Z'));
  let m = pluss(minus(kropp, strek('M176 166 C186 190 188 206 184 222 M340 176 C326 196 324 214 332 230', 9), ell(112, 160, 5)), skjegg, horn);
  const sol = minus(ell(290, 110, 78), pluss(strek([...kropp.map((p) => p.map(({ X, Y }) => [X / S, Y / S])).map((p) => [...p, p[0]])], 22), kropp), rute(180, 142, 240, 9), rute(180, 120, 240, 7), strek([...horn.map((p) => p.map(({ X, Y }) => [X / S, Y / S])).map((p) => [...p, p[0]])], 20), horn);
  K.elg = ['Elg', pluss(m, strek('M10 338 L470 338', 12), gran(424, 338, 190, 6), gran(30, 338, 84, 4), gran(462, 338, 120, 5)), sol];
}
{ // Nordlys over granskogen
  let l = []; for (const [d, n] of [['M20 170 C90 70 150 190 230 110 C300 40 350 140 430 70 C480 30 520 60 560 30', 0], ['M40 220 C110 130 170 236 250 164 C320 100 370 190 450 126 C500 90 540 116 572 92', 1]]) {
    const p = linjer(d)[0]; const topp = p.map(([x, y], i) => [x, y - 46 - 14 * sin(i * 0.9)]); const f = poly(...p, ...topp.reverse()); let riller = []; p.forEach(([x, y], i) => { if (i % 4 === 2) riller.push([[x, y - 4], [x, y - 80]]); }); l = pluss(l, minus(f, strek(riller, 6))); if (n) l = pluss(l, []); }
  let m = []; for (const [x, h] of [[30, 120], [78, 164], [124, 116], [176, 150], [226, 104], [276, 132], [330, 172], [380, 118], [430, 152], [482, 110], [530, 176], [574, 126]]) m = pluss(m, minus(gran(x, 346, h, 5), []));
  l = minus(l, strek([...m.map((p) => p.map(({ X, Y }) => [X / S, Y / S])).map((p) => [...p, p[0]])], 14), m);
  K.nordlys = ['Nordlys', pluss(m, strek('M4 350 L600 350', 14), stjerne(60, 70, 11), stjerne(180, 40, 14), stjerne(330, 22, 10), stjerne(470, 160, 1)), l];
}
{ // Seilbåt og bølger
  let m = pluss(fyll('M96 268 L330 268 C322 296 306 314 284 322 L140 322 C118 312 102 292 96 268Z'), rute(200, 40, 9, 222));
  const seil = minus(fyll('M218 50 C282 104 316 176 322 250 L218 250Z'), strek('M218 110 L300 122 M218 158 L320 172 M218 206 L330 220', 8)), fokk = minus(fyll('M192 74 C150 122 122 184 112 250 L192 250Z'), strek('M192 140 L130 156 M192 194 L110 210', 8));
  m = pluss(minus(m, strek('M116 290 L312 290', 8)), seil, fokk);
  let b = []; for (const [y, x0, n] of [[334, 10, 6], [362, 44, 5], [390, 78, 4]]) { let d = `M${x0} ${y}`; for (let i = 0; i < n; i++) d += ` q17 -24 34 0 q17 14 34 0`; b = pluss(b, strek(d, 11)); }
  m = pluss(minus(m, strek('M10 334 q17 -24 34 0 q17 14 34 0 q17 -24 34 0 q17 14 34 0 q17 -24 34 0 q17 14 34 0 q17 -24 34 0 q17 14 34 0 q17 -24 34 0 q17 14 34 0 q17 -24 34 0', 28)), b);
  const sol = minus(ell(330, 96, 46), pluss(fyll('M208 34 C300 100 334 180 338 262 L208 262Z')));
  K.seilbat = ['Seilbåt', pluss(m, flytt(fugl, 40, 90, 0.62), flytt(fugl, 92, 56, 0.44)), pluss(sol, fyll('M204 36 L204 10 L160 20Z'))];
}
{ // Fisk med mønster
  const kropp = fyll('M20 130 C70 50 190 30 300 96 C330 114 352 128 372 132 C352 138 330 152 300 168 C190 232 70 212 20 130Z'), hale = fyll('M352 132 C390 110 420 74 452 58 C440 96 438 166 452 206 C420 190 390 156 352 132Z');
  let sk = []; for (let r = 0; r < 7; r++) for (let i = 0; i < 9; i++) { const x = 128 + i * 27, y = 54 + r * 24 + (i % 2 ? 12 : 0); sk = pluss(sk, strek(`M${x} ${y} q20 12 0 24`, 6.5)); }
  const inne = felles(sk, fyll('M126 60 C190 50 250 72 330 122 L330 142 C250 190 190 212 126 202Z'));
  let m = pluss(minus(kropp, inne, strek('M112 62 C132 104 132 158 112 200', 10), ell(68, 112, 15)), minus(hale, strek('M384 128 L434 92 M384 134 L432 130 M384 140 L434 172', 7)), ell(68, 112, 7), fyll('M150 40 C180 6 236 4 270 34 L262 66 C224 50 188 46 150 52Z'), fyll('M170 218 C186 246 214 252 236 242 L226 204Z'));
  m = minus(m, strek('M154 45 C190 40 226 44 262 60', 7), strek('M184 34 L190 12 M212 34 L222 8 M238 40 L252 20', 6), strek('M20 134 C36 142 50 142 60 136', 6));
  let bo = pluss(strek('M10 262 q17 -20 34 0 q17 14 34 0 q17 -20 34 0 q17 14 34 0 q17 -20 34 0 q17 14 34 0 q17 -20 34 0 q17 14 34 0 q17 -20 34 0 q17 14 34 0 q17 -20 34 0 q17 14 34 0', 10), minus(ell(20, 60, 11), ell(20, 60, 4)), ell(44, 34, 6), ell(8, 30, 5));
  K.fisk = ['Fisk', m, bo];
}
{ // Fugler på blomstergren
  const f = pluss(fyll('M0 40 C-2 14 22 -6 46 0 C62 4 70 18 72 32 C92 44 116 62 140 88 L104 80 C86 96 52 100 28 84 C10 72 0 58 0 40Z'), poly([2, 22], [-20, 32], [2, 40]));
  const fu = minus(f, ell(22, 24, 5), strek('M46 44 C60 62 82 72 104 74 M38 56 C52 74 66 80 82 82', 7));
  const blomst = (x, y, r) => { let b = []; for (let i = 0; i < 6; i++) b = pluss(b, ror(ell(x, y - r * 0.62, r * 0.27, r * 0.42), x, y, i * 60)); return minus(b, ell(x, y, r * 0.3)); };
  let m = pluss(strek('M0 176 C90 150 150 190 250 164 C340 142 400 172 480 140', 12), strek('M70 164 C66 130 50 114 30 104 M392 158 C400 124 420 108 446 98 M250 164 C256 196 276 212 300 220 M160 172 C150 200 130 212 106 216', 8), flytt(fu, 128, 72, 1), flytt(fu, 368, 62, 1, 0, true));
  for (const [x, y, v, k] of [[50, 116, 250, 1], [62, 134, 330, 0.9], [420, 110, 300, 1], [402, 132, 210, 0.9], [276, 210, 80, 0.9], [262, 188, 150, 0.9], [136, 208, 100, 0.9], [150, 190, 30, 0.8], [30, 168, 160, 1], [456, 148, 40, 1]]) m = pluss(m, flytt(bladMedNerve(44, 15, 5.5), x, y, k, v));
  let a = []; for (const [x, y, r] of [[26, 92, 32], [454, 86, 34], [312, 230, 30], [94, 226, 28]]) { m = minus(m, ell(x, y, r * 1.12)); m = pluss(m, ell(x, y, r * 0.19)); a = pluss(a, blomst(x, y, r)); }
  K.fugler = ['Fugler på gren', m, a];
}
{ // Folkekunst, symmetrisk
  const v = pluss(strek('M200 372 C196 320 150 320 118 290 C84 256 92 206 128 200 C156 196 166 226 146 236', 11), strek('M200 300 C176 280 172 240 184 204', 9), strek('M118 290 C90 300 64 292 50 268', 9));
  let h = v; for (const [x, y, w, k] of [[104, 270, 160, 1], [92, 240, 230, 1], [160, 320, 120, 1], [186, 240, 215, 0.9], [150, 308, 280, 0.8], [58, 278, 120, 0.8]]) h = pluss(h, flytt(blad(44, 14), x, y, k, w));
  const tul = pluss(fyll('M184 206 C150 184 146 140 156 112 C168 124 178 132 184 146 C190 126 194 112 200 100 L200 206Z'));
  let m = pluss(speil(h, 200), speil(minus(tul, strek('M184 190 C170 176 166 156 168 142', 7), strek('M200 100 L200 206', 9)), 200));
  const hj = fyll('M200 92 C186 60 146 58 146 28 C146 4 180 -4 200 22 C220 -4 254 4 254 28 C254 58 214 60 200 92Z');
  const blomst = (x, y) => { let b = []; for (let i = 0; i < 8; i++) b = pluss(b, ror(fyll(`M${x} ${y - 7} C${x - 11} ${y - 16} ${x - 8} ${y - 30} ${x} ${y - 32} C${x + 8} ${y - 30} ${x + 11} ${y - 16} ${x} ${y - 7}Z`), x, y, i * 45)); return b; };
  m = minus(m, speil(ell(44, 246, 40), 200));
  K.folkekunst = ['Folkekunst', pluss(m, speil(ell(44, 246, 6), 200), speil(ell(148, 252, 7), 200), ell(200, 392, 10), speil(ell(176, 394, 6), 200)), pluss(hj, speil(blomst(44, 246), 200))];
}
{ // Blomstereng
  let m = [], a = [];
  const stilk = (d, b = 7) => { m = pluss(m, strek(d, b)); }, bl = (x, y, v, k = 1) => { m = pluss(m, flytt(blad(46, 9), x, y, k, v)); };
  stilk('M70 300 C66 230 76 180 62 112'); bl(68, 250, -40); bl(70, 220, 215); { let b = []; for (let i = 0; i < 12; i++) b = pluss(b, ror(ell(62, 66, 6.5, 19), 62, 90, i * 30)); a = pluss(a, minus(b, ell(62, 90, 13))); m = pluss(minus(m, ell(62, 90, 46)), ell(62, 90, 9)); }
  stilk('M160 300 C164 240 150 200 156 150'); bl(160, 260, 210); bl(158, 230, -35); a = pluss(a, minus(fyll('M124 90 C126 140 140 154 156 154 C172 154 186 140 188 90 C178 98 172 100 168 112 C164 100 160 94 156 84 C152 94 148 100 144 112 C140 100 134 98 124 90Z'), strek('M156 112 L156 138', 6)));
  stilk('M246 300 C240 220 252 160 244 60'); for (let i = 0; i < 9; i++) { const y = 62 + i * 17, s = 6 + i * 1.6; m = pluss(m, ell(244 - s - 4, y, s * 0.95, 7, -25), ell(244 + s + 4, y, s * 0.95, 7, 25)); } bl(246, 262, -30); bl(245, 270, 212);
  stilk('M330 300 C336 240 322 190 334 130'); bl(332, 250, -45, 1.1); bl(330, 236, 222, 1); { let b = []; for (let i = 0; i < 5; i++) b = pluss(b, ror(ell(334, 78, 17, 21), 334, 104, i * 72)); a = pluss(a, minus(b, strek('M334 104 L334 74 M334 104 L362 95 M334 104 L352 129 M334 104 L316 129 M334 104 L306 95', 4.5), ell(334, 104, 14))); m = pluss(minus(m, ell(334, 104, 16)), ell(334, 104, 9)); }
  stilk('M420 300 C414 250 428 210 418 176'); for (let i = 0; i < 13; i++) { const v = -PI / 2 + (i - 6) * 0.42, x = 418 + 50 * cos(v), y = 164 + 50 * sin(v) * 1.02; m = pluss(m, strek([[[418, 172], [x, y]]], 4.6), ell(x, y, 7)); } bl(420, 262, -35); bl(418, 240, 215);
  for (const [x, h, k] of [[20, 60, -14], [36, 84, 8], [110, 70, 10], [120, 96, -8], [200, 82, -14], [208, 60, 12], [286, 92, 9], [294, 64, -12], [374, 72, 12], [382, 98, -6], [460, 78, 10], [474, 54, 16]]) m = pluss(m, fyll(`M${x - 5} 302 Q${x} ${302 - h * 0.6} ${x + k} ${302 - h} Q${x + 7} ${302 - h * 0.5} ${x + 6} 302Z`));
  const b = pluss(flytt(fyll('M0 0 C-10 -30 -42 -34 -42 -12 C-42 4 -20 8 0 4 C-18 10 -28 26 -16 32 C-6 36 0 18 0 4Z'), 420, 66, 1, 14), flytt(fyll('M0 0 C-10 -30 -42 -34 -42 -12 C-42 4 -20 8 0 4 C-18 10 -28 26 -16 32 C-6 36 0 18 0 4Z'), 426, 66, 1, 14, true));
  K.blomstereng = ['Blomstereng', pluss(m, strek('M4 306 L488 306', 10)), pluss(a, b)];
}
{ // Bjørn, geometrisk
  let m = pluss(poly([200, 366], [120, 316], [70, 218], [84, 126], [150, 84], [200, 78]), ell(98, 96, 42));
  m = minus(m, ell(98, 96, 20), strek('M84 126 L140 96', 8), strek('M150 84 L160 170 L70 218 M160 170 L200 196 M160 170 L134 236 L70 218 M134 236 L120 316 M200 78 L200 110', 8, true), poly([200, 204], [158, 190], [140, 240], [138, 300], [200, 338]), poly([112, 184], [146, 180], [138, 196], [122, 198]));
  m = pluss(m, minus(poly([200, 216], [164, 202], [150, 242], [148, 294], [200, 324]), []));
  m = minus(speil(m, 200), poly([158, 226], [242, 226], [226, 262], [174, 262]), strek('M200 262 L200 288 L176 304 M200 288 L224 304', 9, true));
  m = pluss(m, speil(poly([118, 186], [142, 183], [136, 193], [124, 194]), 200));
  K.bjorn = ['Bjørn', m, pluss(poly([170, 234], [230, 234], [220, 254], [180, 254]), speil(ell(98, 96, 13), 200))];
}
{ // Krans av blader
  let m = [], a = []; const cx = 200, cy = 200, r = 150;
  for (const sp of [1, -1]) { m = pluss(m, strek([Array.from({ length: 40 }, (_, i) => { const v = PI / 2 + sp * (0.12 + (i / 39) * 2.72); return [cx + r * cos(v), cy + r * sin(v)]; })], 7)); for (let i = 0; i < 13; i++) { const v = PI / 2 + sp * (0.26 + i * 0.2), x = cx + r * cos(v), y = cy + r * sin(v), g = (v * 180) / PI + sp * 90; m = pluss(m, flytt(bladMedNerve(44, 13, 5), x, y, 1 - i * 0.02, g - sp * 38), flytt(bladMedNerve(40, 12, 5), x, y, 1 - i * 0.02, g + sp * 38)); if (i % 3 === 1) { const q = r + 34; a = pluss(a, ell(cx + q * cos(v + sp * 0.1), cy + q * sin(v + sp * 0.1), 7.5)); } } }
  a = pluss(a, fyll('M200 374 C190 352 162 350 162 330 C162 314 186 308 200 326 C214 308 238 314 238 330 C238 350 210 352 200 374Z')); m = minus(m, ell(200, 340, 50, 42), ...[]);
  K.krans = ['Bladkrans', minus(m, strek(a.map((p) => [...p, p[0]].map(({ X, Y }) => [X / S, Y / S])), 6)), a];
}

const ut = {};
for (const [id, [navn, m, a]] of Object.entries(K)) {
  const aks = pluss(a), hoved = minus(pluss(m), strek(aks.map((p) => [...p, p[0]].map(({ X, Y }) => [X / S, Y / S])), 5).length ? aks : []);
  const alle = [...hoved, ...aks].flat(), x0 = Math.min(...alle.map((p) => p.X)), y0 = Math.min(...alle.map((p) => p.Y));
  const til = (f) => ClipperLib.Clipper.CleanPolygons(f, 0.3 * S).filter((p) => p.length > 2 && Math.abs(ClipperLib.Clipper.Area(p)) > 12 * S * S).map((p) => p.map(({ X, Y }) => [Math.round((X - x0) / S * 10) / 10, Math.round((Y - y0) / S * 10) / 10]));
  ut[id] = { navn, b: Math.round((Math.max(...alle.map((p) => p.X)) - x0) / S), h: Math.round((Math.max(...alle.map((p) => p.Y)) - y0) / S), p: til(hoved), a: til(aks) };
}
writeFileSync('src/skilt/kunst.json', JSON.stringify(ut));
console.log(Object.entries(ut).map(([k, v]) => `${k} ${v.b}x${v.h} ${v.p.flat().length + v.a.flat().length}`).join('\n'), JSON.stringify(ut).length);
