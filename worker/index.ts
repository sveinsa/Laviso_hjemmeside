// Butikkserver for laviso.no. Kjører på Cloudflare og svarer på /api/*.
// Kunden velger varer på nettsiden, men pris og frakt regnes alltid ut her.
import data from './data.json';
import pdf from './pdf.json';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { panelfarger, type Statusskilt } from '../delt/status';
import { printfil, printfiler, beholdninger, betalingsvalg, egen, FAKTURAFRIST, finnValg, kapitler, kr, lagVare, lesEget, regnUt, selgerLinjer, type Betaling, type Levering, type Linje, tilOre, produksjon } from '../delt/butikk';
import { BIT, type Modell } from '../delt/modell';
import { Avvist, rediger } from './rediger';
import * as vipps from './vipps';

export interface Env {
  DB: D1Database;
  SPERRE?: RateLimit;
  ADMIN_NOKKEL?: string;
  GITHUB_NOKKEL?: string; GITHUB_URL?: string; // for redigering på /admin. GITHUB_URL er bare for lokal testing.
  VIPPS_MILJO?: string; // «test» (standard) eller «produksjon»
  VIPPS_CLIENT_ID?: string; VIPPS_CLIENT_SECRET?: string; VIPPS_SUBSCRIPTION_KEY?: string; VIPPS_MSN?: string;
  NETTSTED?: string; // adressen bildene i e-postene hentes fra
  VIPPS_URL?: string; TESTMODUS?: string; // bare for lokal testing
  RESEND_API_KEY?: string; MAIL_FRA?: string; RESEND_URL?: string;
  TURNSTILE_SITEKEY?: string; TURNSTILE_SECRET?: string; // robotsperre i kontaktskjemaet
  TURNSTILE_URL?: string; // bare for lokal testing
}
interface Ordre {
  ref: string; opprettet: string; status: string; miljo: string; levering: Levering;
  linjer: string; varesum: number; frakt: number; reservert: number; trukket: number; refundert: number;
  kunde: string | null; merknad: string; epost_sendt: number; betaling: Betaling; fakturanr: number | null; fakturadato: string | null;
}

const butikk: Record<string, any> = data.butikk;
const vilkar: Record<string, any> = data.vilkar;
const varer = Object.entries(data.varer as Record<string, any>).map(([id, v]) => lagVare(id, v));
const paaLager = varer.filter((v) => !v.brukt).flatMap(beholdninger);
/** Ordrer fra før utgavene fikk hvert sitt lager, mangler lagerId */
const fraLager = (l: Linje) => l.lagerId ?? l.id;
const na = () => new Date().toISOString();

class Feil extends Error { constructor(public status: number, melding: string) { super(melding); } }
const svar = (d: unknown, status = 200) => Response.json(d, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
/** Nettbutikken tar imot ekte ordrer, også uten Vipps. TESTMODUS settes bare når koden prøves lokalt. */
const ekte = (env: Env) => env.VIPPS_MILJO === 'produksjon' || env.TESTMODUS !== '1';
/** Vipps vises når nøklene er på plass. Testnøkler gir aldri kunder mulighet til å «betale» med testpenger. */
const vippsKlar = (env: Env) => !!(env.VIPPS_CLIENT_ID && env.VIPPS_CLIENT_SECRET && env.VIPPS_SUBSCRIPTION_KEY && env.VIPPS_MSN) && (env.VIPPS_MILJO === 'produksjon' || env.TESTMODUS === '1');

/** Alt som må være på plass før noen kan handle. */
function mangler(env: Env) {
  const m: string[] = [];
  if (!vippsKlar(env) && !butikk.betal_faktura && !butikk.betal_henting) m.push('En betalingsmåte');
  if ((env.ADMIN_NOKKEL ?? '').length < 20) m.push('ADMIN_NOKKEL på minst 20 tegn');
  if (ekte(env)) {
    if (!butikk.apen) m.push('Nettbutikken står som stengt i Pages CMS');
    if (!butikk.adresse) m.push('Adresse');
    if (!butikk.epost) m.push('E-postadresse');
    if (!env.RESEND_API_KEY) m.push('E-postutsending (RESEND_API_KEY)');
    if (!vilkar.godkjent) m.push('Vilkårene er ikke merket som godkjent');
  }
  return m;
}

let klar: Promise<unknown> | undefined;
const database = (env: Env) => (klar ??= env.DB.batch([
  env.DB.prepare(`CREATE TABLE IF NOT EXISTS ordre (ref TEXT PRIMARY KEY, opprettet TEXT NOT NULL, status TEXT NOT NULL, miljo TEXT NOT NULL, levering TEXT NOT NULL,
    linjer TEXT NOT NULL, varesum INTEGER NOT NULL, frakt INTEGER NOT NULL, reservert INTEGER NOT NULL DEFAULT 0, trukket INTEGER NOT NULL DEFAULT 0,
    refundert INTEGER NOT NULL DEFAULT 0, kunde TEXT, merknad TEXT NOT NULL DEFAULT '', epost_sendt INTEGER NOT NULL DEFAULT 0)`),
  env.DB.prepare('CREATE INDEX IF NOT EXISTS ordre_status ON ordre (status, opprettet)'),
  env.DB.prepare('CREATE TABLE IF NOT EXISTS skilt (id TEXT PRIMARY KEY, opprettet TEXT NOT NULL, ref TEXT, vare TEXT NOT NULL, valg TEXT NOT NULL, utforming TEXT NOT NULL, fil TEXT NOT NULL, bilde TEXT NOT NULL)'),
  env.DB.prepare('CREATE INDEX IF NOT EXISTS skilt_ref ON skilt (ref)'),
  env.DB.prepare('CREATE TABLE IF NOT EXISTS modellfil (id TEXT NOT NULL, nr INTEGER NOT NULL, opprettet TEXT NOT NULL, data TEXT NOT NULL, PRIMARY KEY (id, nr))'),
  // Printfilene eieren laster opp, i biter som base64. De sendes bare til eieren.
  env.DB.prepare('CREATE TABLE IF NOT EXISTS printfil (id TEXT NOT NULL, nr INTEGER NOT NULL, biter INTEGER NOT NULL, navn TEXT NOT NULL, opprettet TEXT NOT NULL, data TEXT NOT NULL, PRIMARY KEY (id, nr))'),
  env.DB.prepare('CREATE TABLE IF NOT EXISTS angre (id INTEGER PRIMARY KEY, mottatt TEXT NOT NULL, ref TEXT NOT NULL, navn TEXT NOT NULL, epost TEXT NOT NULL, melding TEXT NOT NULL, treff INTEGER NOT NULL, ferdig INTEGER NOT NULL DEFAULT 0)'),
  env.DB.prepare('CREATE TABLE IF NOT EXISTS lager (id TEXT PRIMARY KEY, antall INTEGER NOT NULL)'),
  // Tallet fra Pages CMS brukes bare første gang. Etterpå teller ordrene, og ordresiden kan rette.
  ...paaLager.map((v) => env.DB.prepare('INSERT OR IGNORE INTO lager (id, antall) VALUES (?,?)').bind(v.id, v.antall)),
  env.DB.prepare('CREATE TABLE IF NOT EXISTS innstilling (navn TEXT PRIMARY KEY, verdi TEXT NOT NULL)'),
  // Kolonnene kom til etter at databasen var tatt i bruk
]).then(async () => {
  for (const k of ["betaling TEXT NOT NULL DEFAULT 'vipps'", 'fakturanr INTEGER', 'fakturadato TEXT']) await env.DB.prepare(`ALTER TABLE ordre ADD COLUMN ${k}`).run().catch((e) => { if (!/duplicate column/i.test(String(e))) throw e; });
}).catch((e) => { klar = undefined; throw e; }));

const finn = (env: Env, ref: string) => env.DB.prepare('SELECT * FROM ordre WHERE ref = ?').bind(ref).first<Ordre>();

async function epost(env: Env, til: string, emne: string, tekst: string, nokkel: string, mer: { html?: string; attachments?: { filename: string; content: string; content_id?: string }[]; from?: string; reply_to?: string } = {}) {
  if (!env.RESEND_API_KEY || !til) return false;
  const s = await fetch(`${env.RESEND_URL || 'https://api.resend.com'}/emails`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json', 'Idempotency-Key': nokkel },
    body: JSON.stringify({ from: env.MAIL_FRA || 'laviso.no <ordre@laviso.no>', to: [til], subject: emne, text: tekst, ...(butikk.epost && { reply_to: butikk.epost }), ...mer }),
  });
  if (!s.ok) console.error('E-post feilet', s.status, await s.text());
  return s.ok;
}

const selger = () => selgerLinjer(butikk).join('\n');
/** Salgsvilkår og angreskjema, laget av scripts/lag-pdf.mjs når nettsiden bygges */
const papirer = [{ filename: 'Salgsvilkår.pdf', content: pdf.salgsvilkar }, { filename: 'Angreskjema.pdf', content: pdf.angreskjema }];
const varetekst = (o: Ordre) => [
  ...(JSON.parse(o.linjer) as Linje[]).map((l) => `${l.antall} x ${l.tittel}${l.valg ? `, ${l.valg}` : ''}: ${kr(l.sum)}${l.rabatt ? `\n    ${kr(l.ore)} per stk. etter ${l.rabatt} % mengderabatt` : ''}${l.notat ? `\n    ${l.notat}` : ''}${l.tilpasses ? '\n    Lages etter dine ønsker, uten angrerett' : ''}${l.info ? `\n    ${l.info}` : ''}`),
  summer(o),
].join('\n');
const vedHenting = (o: Ordre) => o.betaling === 'henting', medFaktura = (o: Ordre) => o.betaling === 'faktura', medVipps = (o: Ordre) => o.betaling === 'vipps';
const dato = (iso: string, dager = 0) => new Date(Date.parse(iso) + dager * 86_400_000).toLocaleDateString('nb-NO', { timeZone: 'Europe/Oslo', day: '2-digit', month: '2-digit', year: 'numeric' });
const konto = async (env: Env) => (await env.DB.prepare("SELECT verdi FROM innstilling WHERE navn = 'konto'").first<{ verdi: string }>())?.verdi ?? '';
const fakturalinjer = (o: Ordre, kontonr: string) => [`Fakturanummer: ${o.fakturanr}`, `Fakturadato: ${dato(o.fakturadato!)}`, `Forfall: ${dato(o.fakturadato!, FAKTURAFRIST)}`, `Å betale: ${kr(o.varesum + o.frakt)}`, `Kontonummer: ${kontonr}`, `Merk betalingen med: ${o.fakturanr}`];
const summer = (o: Ordre) => [
  o.levering === 'post' ? `Sending i posten${o.frakt ? `, ${o.frakt === tilOre(butikk.frakt_liten) + tilOre(butikk.frakt_emballasje) ? 'Norgespakke liten' : 'Norgespakke stor'}` : ''}: ${kr(o.frakt)}` : `${butikk.henting_navn}: 0 kr`,
  `Totalt: ${kr(o.varesum + o.frakt)}${butikk.mva ? `, inkludert ${butikk.mva} % mva` : ''}`,
  ...(vedHenting(o) && o.status === 'RESERVERT' ? [`Betales ved henting. ${butikk.betal_henting_tekst || ''}`.trim()] : []),
  ...(medFaktura(o) && o.status === 'RESERVERT' ? [`Betales med faktura. ${butikk.betal_faktura_tekst || ''}`.trim()] : []),
].join('\n');

const rens = (s: string) => s.replace(/[&<>"']/g, (t) => `&#${t.charCodeAt(0)};`);
const avsnitt = (s: string) => rens(s).split(/\n{2,}/).filter((x) => x.trim()).map((x) => `<p>${x.trim().replace(/\n/g, '<br>')}</p>`).join('');

const alleFiler = varer.flatMap(printfiler);
/** En printfil som base64, eller undefined når den ikke er lastet opp */
async function hentPrintfil(env: Env, id: string) {
  const { results: r } = await env.DB.prepare('SELECT nr, biter, navn, data FROM printfil WHERE id = ? ORDER BY nr').bind(id).all<{ nr: number; biter: number; navn: string; data: string }>();
  return r.length && r.length === r[0].biter ? { navn: r[0].navn, data: r.map((x) => x.data).join('') } : undefined;
}
const fraB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const tilB64 = (d: Uint8Array) => { let s = ''; for (let i = 0; i < d.length; i += 8192) s += String.fromCharCode(...d.subarray(i, i + 8192)); return btoa(s); };
/** Legger de grå delene til statusskiltet på samme plate som panelet kunden har laget */
function samle3mf(panel: string, graa: string, filament: number): string {
  const a = unzipSync(fraB64(panel)), b = unzipSync(fraB64(graa)), M = '3D/3dmodel.model', K = 'Metadata/model_settings.config', les = (z: Record<string, Uint8Array>, n: string) => strFromU8(z[n]);
  const inni = (s: string, t: string) => { const m = s.match(new RegExp(`<${t}>([\\s\\S]*)</${t}>`)); if (!m) throw new Error(`Mangler ${t} i 3MF`); return m[1]; };
  const bm = les(b, M), bk = inni(les(b, K), 'config').replace(/(key="extruder" value=")\d+/g, `$1${filament}`);
  a[M] = strToU8(les(a, M).replace('</resources>', () => `${inni(bm, 'resources')}</resources>`).replace('</build>', () => `${inni(bm, 'build')}</build>`));
  a[K] = strToU8(les(a, K).replace('</config>', () => `${bk}</config>`));
  return tilB64(zipSync(a, { level: 6 }));
}

async function ordreEpost(env: Env, o: Ordre) {
  const k = JSON.parse(o.kunde || '{}');
  const adresse = o.levering === 'post' ? `\nSendes til:\n${k.navn}\n${k.adresse}\n` : `\n${butikk.henting_navn}. ${butikk.henting_tekst || ''}\n`;
  const linjer = JSON.parse(o.linjer) as Linje[];
  const { results: skilt } = await env.DB.prepare('SELECT id, vare, utforming, fil, bilde FROM skilt WHERE ref = ?').bind(o.ref).all<{ id: string; vare: string; utforming: string; fil: string; bilde: string }>();
  const erModell = (s: { vare: string }) => !!varer.find((v) => v.id === s.vare)?.modell;
  const hei = `Hei ${k.navn}!\n\nTakk for bestillingen. ${vedHenting(o) ? `Du betaler ${kr(o.varesum)} når du henter.` : medFaktura(o) ? 'Du får faktura på SMS og e-post når varen sendes eller hentes.' : 'Beløpet er reservert i Vipps og trekkes når varen er sendt eller hentet.'}\n\nOrdre ${o.ref}`;
  const uten = linjer.filter((l) => l.tilpasses).length;
  const angre = uten === linjer.length ? 'Varene lages spesielt til deg, og har derfor ikke angrerett.' : `Du kan angre kjøpet i 14 dager fra dagen etter at du fikk varen.${uten ? ' Det gjelder ikke varene som lages spesielt til deg.' : ''} Send angreskjemaet, bruk «Angre et kjøp» i nettbutikken, eller svar på denne e-posten.`;
  const slutt = `${adresse}\nAngrerett\n${angre}\n\nVedlagt\nSalgsvilkår, med informasjon om betaling, levering, angrerett, retur, reklamasjon og personvern\nAngreskjema, som du kan fylle ut på telefon eller pc\n\nTa vare på denne e-posten.\n\nHilsen\n${selger()}`;
  // Samme innhold som HTML, med bilde av hver vare. Skilt vises slik kunden utformet dem.
  const bilder: { filename: string; content: string; content_id: string }[] = [];
  const rader = linjer.map((l) => {
    const s = skilt.find((x) => x.id === l.skiltId && x.bilde), vare = varer.find((v) => v.id === l.id);
    if (s) bilder.push({ filename: `${s.vare}-${bilder.length + 1}.${s.bilde.startsWith('/9j/') ? 'jpg' : 'png'}`, content: s.bilde, content_id: `bilde-${bilder.length + 1}` });
    const src = s ? `cid:bilde-${bilder.length}` : (l.bilde ?? vare?.bilder[0]) ? `${env.NETTSTED || 'https://laviso.no'}/${l.bilde ?? vare!.bilder[0]}` : '';
    return `<tr><td style="padding:12px 16px 12px 0;vertical-align:top;border-top:1px solid #ddd">${src ? `<img src="${rens(src)}" width="${s ? 280 : 140}" alt="${rens(l.tittel)}" style="display:block;border-radius:6px;max-width:100%">` : ''}</td><td style="padding:12px 0;vertical-align:top;border-top:1px solid #ddd"><strong>${l.antall} × ${rens(l.tittel)}</strong>${l.valg ? `<br>${rens(l.valg)}` : ''}${l.rabatt ? `<br>${kr(l.ore)} per stk. etter ${l.rabatt} % mengderabatt` : ''}${l.notat ? `<br>${rens(l.notat)}` : ''}${l.tilpasses ? '<br>Lages etter dine ønsker, uten angrerett' : ''}${l.info ? `<br>${rens(l.info)}` : ''}<br>${kr(l.sum)}</td></tr>`;
  }).join('');
  const html = `<div style="font:16px/1.5 Arial,sans-serif;color:#222;max-width:640px">${avsnitt(hei)}<table style="border-collapse:collapse;width:100%">${rader}</table>${avsnitt(summer(o))}${avsnitt(slutt)}</div>`;
  const kunde = await epost(env, k.epost, `Ordrebekreftelse ${o.ref}`, `${hei}\n${varetekst(o)}\n${slutt}`, `${o.ref}-kunde`, { html, attachments: [...bilder, ...papirer] });
  // Skilt ligger ved som 3MF, kartutsnitt som GeoJSON. Begge med bilde.
  const kart = skilt.filter((s) => s.bilde.startsWith('/9j/'));
  const modeller = skilt.filter(erModell), andre = skilt.filter((s) => !erModell(s));
  const erStatus = (s: { vare: string }) => !!varer.find((v) => v.id === s.vare)?.status;
  // Statusskilt: panelet kunden laget, og de grå delene, i én fil
  const mangler3mf: string[] = [], hele = new Map<string, string>();
  for (const s of andre.filter(erStatus)) {
    const d = JSON.parse(s.utforming) as Statusskilt, fl = panelfarger(d), id = `${s.vare}.${d.vinkel ?? 'skra'}`, g = await hentPrintfil(env, id);
    if (g) try { hele.set(s.id, samle3mf(s.fil, g.data, fl.includes('Grå') ? fl.indexOf('Grå') + 1 : fl.length + 1)); } catch (e) { console.error(e); }
    if (!hele.has(s.id)) mangler3mf.push(alleFiler.find((x) => x.id === id)?.tittel ?? id);
  }
  const filer = andre.flatMap((s, i) => { const k = kart.includes(s), n = `${o.ref}-${k ? 'kart' : 'skilt'}-${i + 1}`; return [{ filename: `${n}.${k ? 'geojson' : '3mf'}`, content: hele.get(s.id) ?? s.fil }, { filename: `${n}.${k ? 'jpg' : 'png'}`, content: s.bilde }]; });
  // Ferdige varer som må printes, får filen eieren har lastet opp
  const printes = new Map<string, string>(), medFil: string[] = [];
  for (const l of linjer) { const v = varer.find((x) => x.id === l.id), id = v && !egen(v) && l.lages !== 0 ? printfil(v, l.valg) : undefined; if (id) printes.set(id, l.valg && v!.valg.length ? `${l.tittel}, ${l.valg}` : l.tittel); }
  for (const [id, tittel] of printes) { const f = await hentPrintfil(env, id); if (f) { filer.push({ filename: `${o.ref}-${f.navn}`, content: f.data }); medFil.push(tittel); } else mangler3mf.push(tittel); }
  // Små modellfiler ligger ved. Større hentes på ordresiden.
  let store = 0;
  for (const s of modeller) {
    const m = JSON.parse(s.utforming) as Modell;
    if (m.biter === 1) { const f = await env.DB.prepare('SELECT data FROM modellfil WHERE id = ?').bind(s.id).first<{ data: string }>(); if (f) filer.push({ filename: `${o.ref}-${m.navn}${m.zip ? '.zip' : ''}`, content: f.data }); }
    else if (m.biter) store++;
  }
  const omModell = modeller.length ? `\n\nMODELL FRA KUNDEN\nSjekk før print: at modellen er lov å printe mot betaling, at den ikke er et våpen eller en våpendel, og at vekten stemmer omtrent med beregningen. Krever lisensen at designeren krediteres, legger du ved navn, lenke og lisens.${store ? '\nFilen er for stor til e-post. Last den ned på laviso.no/ordrer.' : ''}` : '';
  const omFiler = `${medFil.length ? `\n\n3MF ligger ved for ${medFil.join(' og ')}.` : ''}${mangler3mf.length ? `\n\nMANGLER 3MF\n${mangler3mf.join('\n')}\nLast den opp på laviso.no/ordrer, så følger den med neste gang.` : ''}`;
  const meg = await epost(env, butikk.epost, `Ny ordre ${o.ref}${vedHenting(o) ? ', betales ved henting' : medFaktura(o) ? ', faktura' : ''}`, `${varetekst(o)}\n${linjer.some(produksjon) ? `\nTIL PRODUKSJON\n${linjer.filter(produksjon).map((l) => ({ ...l, tittel: l.valg && varer.find((v) => v.id === l.id)?.valg.length ? `${l.tittel}, ${l.valg}` : l.tittel })).map((l) => (l.lages === 0 ? `${l.antall} x ${l.tittel}: tas fra lager` : `${l.lages ?? l.antall} x ${l.tittel}: ${produksjon(l)}${l.lages && l.lages < l.antall ? `. ${l.antall - l.lages} tas fra lager` : ''}`)).join('\n')}\n` : ''}${adresse}\n${k.navn}\n${k.epost}\n${k.telefon}${o.merknad ? `\n\nMERK: ${o.merknad}` : ''}${kart.length ? '\n\nKartutsnittet ligger ved som GeoJSON og bilde.' : ''}${omModell}${omFiler}${andre.some(erStatus) ? `\n\n3MF-filen til statusskiltet ${hele.size ? 'har alle delene på én plate: panelet med teksten ned, bunnen, rammen og skyveren. Under bunnen ligger en støtteplate i tapesporet, som vippes ut etter print. Slå derfor av støtte i Bambu Studio.' : 'er panelet med tekst, som legges i de grå delene. Det ligger med teksten ned.'} Filamentene er ${andre.filter(erStatus).map((s) => { const f = panelfarger(JSON.parse(s.utforming)); return (f.includes('Grå') ? f : [...f, 'Grå']).map((x, i) => `${i + 1} ${x.toLowerCase()}`).join(', '); }).join('; ')}.` : ''}${andre.some((s) => !kart.includes(s) && !erStatus(s)) ? '\n\n3MF-filen til skiltet ligger ved. Filament 1 er platen, filament 2 er tekst og motiv, og filament 3 er aksentfargen hvis motivet har en. På fareskilt og forbudsskilt er 1 rød, 2 bunnfargen og 3 svart. Underskilt ligger som eget objekt, og er hvitt i filament 4 når bunnen er blå.' : ''}`, `${o.ref}-meg`, filer.length ? { attachments: filer } : {});
  if (kunde && meg) await env.DB.prepare('UPDATE ordre SET epost_sendt = 1 WHERE ref = ?').bind(o.ref).run();
}

function kundeFra(p: any) {
  const u = p.userDetails ?? {}, s = p.shippingDetails ?? {}, a = s.address ?? {};
  return {
    navn: [u.firstName, u.lastName].filter(Boolean).join(' '), epost: u.email ?? '', telefon: u.mobileNumber ?? '',
    adresse: [a.addressLine1, a.addressLine2, [a.postCode, a.city].filter(Boolean).join(' '), a.country && a.country !== 'NO' ? a.country : ''].filter(Boolean).join('\n'),
  };
}

/** Spør Vipps om en betaling som ikke er avgjort. Trygg å kalle flere ganger. */
async function oppdater(env: Env, o: Ordre, vent?: (p: Promise<unknown>) => void): Promise<Ordre> {
  if (o.status !== 'OPPRETTET') return o;
  if (!medVipps(o)) return bekreft(env, o, 0, JSON.parse(o.kunde || '{}'), '', vent);
  const p = await vipps.hent(env, o.ref);
  if (['ABORTED', 'EXPIRED', 'TERMINATED'].includes(p.state)) {
    await env.DB.prepare("UPDATE ordre SET status = 'AVBRUTT' WHERE ref = ? AND status = 'OPPRETTET'").bind(o.ref).run();
  } else if (p.state === 'AUTHORIZED') {
    const reservert = Number(p.aggregate?.authorizedAmount?.value ?? 0);
    const kunde = kundeFra(p);
    const merknad = [
      reservert !== o.varesum + o.frakt && `Reservert ${kr(reservert)}, men ordren er på ${kr(o.varesum + o.frakt)}.`,
      o.levering === 'post' && !kunde.adresse && 'Adresse mangler. Kontakt kunden.',
    ].filter(Boolean).join(' ');
    return bekreft(env, o, reservert, kunde, merknad, vent);
  }
  return (await finn(env, o.ref))!;
}

/** Ordren er gyldig: tell ned lageret og send e-post. Trygg å kalle flere ganger. */
async function bekreft(env: Env, o: Ordre, reservert: number, kunde: object, merknad: string, vent?: (p: Promise<unknown>) => void): Promise<Ordre> {
  {
    // Lageret telles ned i samme transaksjon som ordren blir gyldig, så det bare skjer én gang
    const linjer = JSON.parse(o.linjer) as Linje[], talt = linjer.filter((l) => paaLager.some((v) => v.id === fraLager(l)));
    const r = (await env.DB.batch([
      ...talt.map((l) => env.DB.prepare("UPDATE lager SET antall = antall - ? WHERE id = ? AND EXISTS (SELECT 1 FROM ordre WHERE ref = ? AND status = 'OPPRETTET')").bind(l.antall, fraLager(l), o.ref)),
      env.DB.prepare("UPDATE ordre SET status = 'RESERVERT', reservert = ?, kunde = ?, merknad = ? WHERE ref = ? AND status = 'OPPRETTET'").bind(reservert, JSON.stringify(kunde), merknad, o.ref),
    ])).at(-1)!;
    if (r.meta.changes) {
      if (talt.length) {
        const igjen = await lagerNa(env);
        for (const l of talt) { const mangler = Math.max(0, -(igjen[fraLager(l)] ?? 0)); l.lages = Math.min(l.antall, mangler); }
        await env.DB.prepare('UPDATE ordre SET linjer = ? WHERE ref = ?').bind(JSON.stringify(linjer), o.ref).run();
      }
      const sending = ordreEpost(env, (await finn(env, o.ref))!).catch((e) => console.error(e));
      if (vent) vent(sending); else await sending;
    }
  }
  return (await finn(env, o.ref))!;
}

/** Antall på lager nå */
async function lagerNa(env: Env): Promise<Record<string, number>> {
  await database(env);
  const r = await env.DB.prepare('SELECT id, antall FROM lager').all<{ id: string; antall: number }>();
  return Object.fromEntries(r.results.filter((x) => paaLager.some((v) => v.id === x.id)).map((x) => [x.id, x.antall]));
}

/** Brukte varer som er kjøpt */
async function solgte(env: Env) {
  if (mangler(env).length) return [];
  await database(env);
  const r = await env.DB.prepare("SELECT linjer FROM ordre WHERE miljo = ? AND status IN ('RESERVERT','FULLFORT')").bind(ekte(env) ? 'produksjon' : 'test').all<{ linjer: string }>();
  return varer.filter((v) => v.brukt && r.results.some((o) => o.linjer.includes(`"id":"${v.id}"`))).map((v) => v.id);
}

const nyId = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');

/** Tar imot et skilt eller et kartutsnitt rett før betaling: valgene, filen og bildet */
async function nyttSkilt(env: Env, k: any) {
  if (mangler(env).length) throw new Feil(503, 'Nettbutikken er ikke åpen ennå.');
  const vare = varer.find((v) => v.id === k.id && egen(v)), valg = vare && (vare.modell || vare.status ? '' : finnValg(vare, k.valg)?.navn);
  if (!vare || valg === undefined) throw new Feil(400, 'Velg størrelse.');
  const u = lesEget(vare, { ...k, valg });
  if (typeof u === 'string') throw new Feil(400, u);
  const ok = (v: unknown, start: string, maks: number): v is string => typeof v === 'string' && v.startsWith(start) && v.length <= maks && /^[A-Za-z0-9+/]+={0,2}$/.test(v);
  if (vare.modell) {
    const m = u.data as Modell;
    if (m.kilde === 'fil' && !m.biter) throw new Feil(400, 'Modellen kunne ikke lagres. Prøv igjen.');
    if (k.bilde && !ok(k.bilde, 'iVBORw0KGgo', 700_000)) throw new Feil(400, 'Modellen kunne ikke lagres. Prøv igjen.');
    // Databasen har plass til 500 MB. Ordrene skal alltid få plass.
    const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM modellfil').first<{ n: number }>();
    if (m.biter && n!.n + m.biter > 200) throw new Feil(503, `Det er ikke plass til flere filer akkurat nå. Send modellen til ${butikk.epost}.`);
  }
  // Skilt er 3MF og PNG. Kart er GeoJSON og JPEG. Modeller kommer i biter etterpå.
  else if (!ok(k.fil, vare.kart ? 'eyJ' : 'UEsDB', 1_100_000) || !ok(k.bilde, vare.kart ? '/9j/' : 'iVBORw0KGgo', 700_000)) throw new Feil(400, vare.kart ? 'Kartutsnittet kunne ikke lagres. Prøv igjen.' : 'Skiltet kunne ikke lagres. Prøv et enklere bilde.');
  const id = nyId();
  await env.DB.prepare('INSERT INTO skilt (id, opprettet, vare, valg, utforming, fil, bilde) VALUES (?,?,?,?,?,?,?)').bind(id, na(), vare.id, valg, JSON.stringify(u.data), vare.modell ? '' : k.fil, k.bilde || '').run();
  return { id };
}

/** Én bit av modellfilen, som base64. Tas bare imot til en modell som ikke er bestilt ennå. */
async function nyBit(env: Env, id: string, nr: number, data: string) {
  const s = await env.DB.prepare('SELECT vare, utforming FROM skilt WHERE id = ? AND ref IS NULL').bind(id).first<{ vare: string; utforming: string }>();
  if (!s || !varer.find((v) => v.id === s.vare)?.modell || !Number.isInteger(nr) || nr < 0 || nr >= (JSON.parse(s.utforming) as Modell).biter) throw new Feil(400, 'Modellen kunne ikke lagres. Prøv igjen.');
  if (!data || data.length > BIT || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) throw new Feil(400, 'Modellen kunne ikke lagres. Prøv igjen.');
  await env.DB.prepare('INSERT OR REPLACE INTO modellfil (id, nr, opprettet, data) VALUES (?,?,?,?)').bind(id, nr, na(), data).run();
  return { ok: true };
}

async function nyOrdre(env: Env, k: any, opphav: string, vent: (p: Promise<unknown>) => void) {
  if (mangler(env).length) throw new Feil(503, 'Nettbutikken er ikke åpen ennå.');
  if (!['post', 'henting'].includes(k.levering)) throw new Feil(400, 'Velg levering.');
  if (k.godtatt !== true) throw new Feil(400, 'Du må godta salgsvilkårene.');
  if (!Array.isArray(k.linjer) || !k.linjer.length || k.linjer.length > 30) throw new Feil(400, 'Handlekurven er tom.');
  const levering = k.levering as Levering, betaling = k.betaling as Betaling;
  let kunde: { navn: string; epost: string; telefon: string; adresse: string } | null = null;
  const maate = betalingsvalg(levering, k.linjer.map((l: any) => varer.find((v) => v.id === l?.id)).filter(Boolean), butikk, vippsKlar(env)).find((b) => b.id === betaling);
  if (!maate) throw new Feil(400, 'Velg betaling.');
  if (maate.av) throw new Feil(400, maate.om);
  if (betaling !== 'vipps') {
    const [navn, epost, telefon] = [k.kunde?.navn, k.kunde?.epost, k.kunde?.telefon].map((v) => String(v ?? '').replace(/\s+/g, ' ').trim());
    if (navn.length < 2 || navn.length > 100) throw new Feil(400, 'Skriv navnet ditt.');
    if (epost.length > 200 || !gyldigEpost(epost)) throw new Feil(400, 'Skriv inn en gyldig e-postadresse.');
    if (!gyldigTelefon(telefon)) throw new Feil(400, 'Skriv inn et gyldig mobilnummer.');
    let adresse = '';
    if (betaling === 'faktura') {
      const [gate, postnr, sted] = [k.kunde?.adresse, k.kunde?.postnr, k.kunde?.sted].map((v) => String(v ?? '').replace(/\s+/g, ' ').trim());
      if (gate.length < 2 || gate.length > 150) throw new Feil(400, 'Skriv adressen din.');
      if (!/^\d{4}$/.test(postnr) || sted.length < 2 || sted.length > 60) throw new Feil(400, 'Skriv postnummer og poststed.');
      if (k.over18 !== true) throw new Feil(400, 'Du må være over 18 år for å få faktura.');
      adresse = `${gate}\n${postnr} ${sted}`;
    }
    kunde = { navn, epost, telefon, adresse };
  }
  // Skilt hentes fra det som ble lagret, så ordren alltid stemmer med filen
  const ider: string[] = [];
  for (const l of k.linjer) {
    const vare = varer.find((v) => v.id === l?.id);
    if (!vare || !egen(vare)) continue;
    const s = await env.DB.prepare('SELECT vare, valg, utforming FROM skilt WHERE id = ? AND ref IS NULL').bind(String(l.skiltId ?? '')).first<{ vare: string; valg: string; utforming: string }>();
    if (!s || s.vare !== l.id || ider.includes(l.skiltId)) throw new Feil(400, `${vare.tittel} må lagres på nytt. Prøv en gang til.`);
    ider.push(l.skiltId); l.valg = s.valg; const d = JSON.parse(s.utforming); l[vare.kart ? 'utsnitt' : vare.modell ? 'modell' : 'skilt'] = d;
    if (vare.modell && d.biter) {
      const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM modellfil WHERE id = ?').bind(l.skiltId).first<{ n: number }>();
      if (n?.n !== d.biter) throw new Feil(400, 'Hele modellfilen kom ikke frem. Prøv en gang til.');
    }
  }
  const u = regnUt(k.linjer, levering, ekte(env) ? varer.filter((v) => !v.eksempel) : varer.map((v) => ({ ...v, apner: '', apnerFarger: '' })), butikk);
  if (u.feil.length) throw new Feil(400, u.feil.join(' '));
  if (k.sum !== u.sum) throw new Feil(409, 'En pris er endret. Last siden på nytt og se over handlekurven.');

  const tilfeldig = [...crypto.getRandomValues(new Uint8Array(12))].map((b) => 'abcdefghjkmnpqrstuvwxyz23456789+'[b & 31].replace('+', 'w')).join('');
  const ref = `lav-${na().slice(2, 10).replace(/-/g, '')}-${tilfeldig}`;
  // En brukt vare finnes i ett eksemplar. Sjekk og lagring skjer i samme setning, så to kunder ikke kan få den samtidig.
  const miljo = ekte(env) ? 'produksjon' : 'test';
  const brukte = u.linjer.filter((l) => varer.find((v) => v.id === l.id)?.brukt);
  const ledig = brukte.map(() => ` AND NOT EXISTS (SELECT 1 FROM ordre WHERE miljo = ? AND status IN ('OPPRETTET','RESERVERT','FULLFORT') AND instr(linjer, ?) > 0)`).join('');
  const lagret = await env.DB.prepare(`INSERT INTO ordre (ref, opprettet, status, miljo, levering, linjer, varesum, frakt, betaling, kunde) SELECT ?,?,?,?,?,?,?,?,?,? WHERE 1=1${ledig}`)
    .bind(ref, na(), 'OPPRETTET', miljo, levering, JSON.stringify(u.linjer), u.varesum, u.frakt, betaling, kunde && JSON.stringify(kunde), ...brukte.flatMap((l) => [miljo, `"id":"${l.id}"`])).run();
  if (!lagret.meta.changes) throw new Feil(409, `${brukte.map((l) => l.tittel).join(' eller ')} er solgt, eller holdes av til en annen kunde akkurat nå. Prøv igjen om litt, eller fjern varen fra handlekurven.`);

  for (const id of ider) await env.DB.prepare('UPDATE skilt SET ref = ? WHERE id = ?').bind(ref, id).run();

  if (betaling !== 'vipps') {
    await oppdater(env, (await finn(env, ref))!, vent);
    return { ref, url: `${opphav}/shop/?ordre=${ref}` };
  }

  const sats = Number(butikk.mva) || 0;
  const vippsbetaling = {
    amount: { currency: 'NOK', value: u.varesum }, // Vipps legger til frakten
    paymentMethod: { type: 'WALLET' }, userFlow: 'WEB_REDIRECT', reference: ref,
    returnUrl: `${opphav}/shop/?ordre=${ref}`,
    paymentDescription: `Ordre fra laviso.no`,
    profile: { scope: levering === 'post' ? 'name email phoneNumber address' : 'name email phoneNumber' },
    ...(levering === 'post' && {
      shipping: { fixedOptions: [{ brand: 'POSTEN', type: 'HOME_DELIVERY', isDefault: true, options: [{ id: 'post', name: u.fraktnavn, amount: { currency: 'NOK', value: u.frakt }, isDefault: true }] }] },
    }),
    receipt: {
      bottomLine: { currency: 'NOK' },
      orderLines: u.linjer.map((l, i) => {
        const mva = Math.round((l.sum * sats) / (100 + sats));
        return { id: `${i + 1}-${l.id}`.slice(0, 60), name: `${l.tittel}${l.valg ? `, ${l.valg}` : ''}`, totalAmount: l.sum, totalAmountExcludingTax: l.sum - mva, totalTaxAmount: mva, taxRate: sats * 100, unitInfo: { unitPrice: l.ore, quantity: String(l.antall), quantityUnit: 'PCS' } };
      }),
    },
  };
  try {
    const p = await vipps.opprett(env, ref, vippsbetaling);
    if (!/^https:\/\//.test(p.redirectUrl ?? '') && !env.VIPPS_URL) throw new Error('Vipps ga ingen adresse');
    return { ref, url: p.redirectUrl };
  } catch (e) {
    console.error(e);
    // Ordren blir stående. Oppryddingen avklarer den mot Vipps.
    throw new Feil(502, 'Vi fikk ikke kontakt med Vipps. Du er ikke belastet. Prøv igjen om litt.');
  }
}

async function angre(env: Env, k: any) {
  const [ref, navn, adr, melding] = [k.ref, k.navn, k.epost, k.melding].map((v) => String(v ?? '').trim().slice(0, 1000));
  if (!ref || !navn || !/^\S+@\S+\.\S+$/.test(adr)) throw new Feil(400, 'Fyll inn ordrenummer, navn og e-post.');
  const o = await finn(env, ref.toLowerCase());
  const treff = !!o && JSON.parse(o.kunde || '{}').epost?.toLowerCase() === adr.toLowerCase();
  const mottatt = na();
  const r = await env.DB.prepare('INSERT INTO angre (mottatt, ref, navn, epost, melding, treff) VALUES (?,?,?,?,?,?)').bind(mottatt, ref, navn, adr, melding, treff ? 1 : 0).run();
  const tid = new Date(mottatt).toLocaleString('nb-NO', { timeZone: 'Europe/Oslo', dateStyle: 'long', timeStyle: 'short' });
  const tekst = `Melding om bruk av angrerett\n\nMottatt: ${tid}\nOrdre: ${ref}\nNavn: ${navn}\nE-post: ${adr}\n${melding ? `\n${melding}\n` : ''}`;
  const nr = r.meta.last_row_id;
  await epost(env, butikk.epost, `Angrerett: ordre ${ref}`, tekst + (treff ? '' : '\nOrdrenummer og e-post passer ikke sammen. Sjekk med kunden.'), `angre-${mottatt}-${nr}-meg`);
  // Bekreftelsen går bare til en adresse vi kjenner, så skjemaet ikke kan brukes til å sende post til andre
  const sendt = treff && (await epost(env, adr, `Vi har mottatt angremeldingen for ordre ${ref}`, `${tekst}\nVi tar kontakt om retur og tilbakebetaling.\n\n${selger()}`, `angre-${mottatt}-${nr}`));
  return { mottatt: tid, sendt };
}

const gyldigEpost = (s: string) => /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(s);
const gyldigTelefon = (s: string) => s.length <= 30 && /^\+?[\d ()-]+$/.test(s) && s.replace(/\D/g, '').length >= 8;
/** Robotsperren er på når begge nøklene er satt i Cloudflare. */
const robotsperre = (env: Env) => (env.TURNSTILE_SITEKEY && env.TURNSTILE_SECRET ? env.TURNSTILE_SITEKEY : '');
/** Stopper avsendere Turnstile ikke godkjenner. Er feilen vår eller Cloudflares, slipper meldingen gjennom, så ingen kunder mistes. */
async function sjekkRobot(env: Env, kode: unknown, ip: string) {
  if (!robotsperre(env)) return;
  const avvis = () => new Feil(403, `Vi fikk ikke bekreftet at du ikke er en robot. Prøv igjen, eller skriv til ${butikk.epost}.`);
  if (typeof kode !== 'string' || !kode || kode.length > 2048) throw avvis();
  let r: { success?: boolean; 'error-codes'?: string[] };
  try {
    const s = await fetch(env.TURNSTILE_URL || 'https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(5000),
      body: JSON.stringify({ secret: env.TURNSTILE_SECRET, response: kode, ...(ip && { remoteip: ip }) }),
    });
    r = await s.json();
  } catch (e) { console.error('Turnstile svarte ikke', e); return; }
  if (r.success === true) return;
  const koder = r['error-codes'] ?? [];
  if (koder.some((k) => /input-secret|internal-error/.test(k))) { console.error('Turnstile er satt opp feil', koder); return; }
  throw avvis();
}

/** Kontaktskjemaet på forsiden. Meldingen går til oss, og til avsenderen hvis han ber om kopi. Den lagres ikke her. */
async function kontakt(env: Env, k: any, ip: string) {
  if (k?.nettside) return { ok: true }; // skjult felt, bare roboter fyller det ut
  const [navn, adr, telefon] = [k?.navn, k?.epost, k?.telefon].map((v) => String(v ?? '').replace(/\s+/g, ' ').trim());
  const melding = String(k?.melding ?? '').trim();
  const sms = k?.svar === 'sms';
  const adrOk = gyldigEpost(adr);
  const tlfOk = gyldigTelefon(telefon);
  if (!navn || navn.length > 100 || adr.length > 200 || telefon.length > 30 || !melding || melding.length > 4000) throw new Feil(400, 'Fyll inn navn, kontaktinformasjon og melding.');
  if (sms ? !tlfOk : !adrOk) throw new Feil(400, sms ? 'Skriv inn et gyldig mobilnummer.' : 'Skriv inn en gyldig e-postadresse.');
  if (adr && !adrOk) throw new Feil(400, 'Sjekk e-postadressen, eller la feltet stå tomt.');
  await sjekkRobot(env, k['cf-turnstile-response'], ip);
  const slik = sms ? `Ønsker svar på SMS: ${telefon}` : `Ønsker svar på e-post. Svar på denne e-posten for å svare ${navn}.`;
  const sendt = await epost(env, butikk.epost, `Melding fra ${navn}${sms ? ' (svar på SMS)' : ''}`, `${melding}\n\n${[navn, adr, telefon].filter(Boolean).join('\n')}\n\n${slik}\n\nSendt fra kontaktskjemaet på laviso.no.`, `kontakt-${crypto.randomUUID()}`, adr ? { reply_to: adr } : {});
  if (!sendt) throw new Feil(502, `Meldingen ble ikke sendt. Prøv igjen, eller skriv til ${butikk.epost}.`);
  // Går kopien galt, er meldingen likevel levert
  const kopi = !!adr && k?.kopi === true && (await epost(env, adr, 'Vi har fått meldingen din', `Hei!\n\nVi har fått meldingen din, og ${sms ? `svarer på SMS til ${telefon}` : 'svarer på e-post'} så snart vi kan.\n\nDette skrev du:\n\n${melding}\n\nHar du ikke skrevet til oss, kan du se bort fra denne e-posten.\n\n${selger()}`, `kontaktkopi-${crypto.randomUUID()}`).catch(() => false));
  return { ok: true, kopi };
}

async function erAdmin(env: Env, req: Request) {
  const gitt = (req.headers.get('Authorization') ?? '').replace(/^Bearer /, '');
  if ((env.ADMIN_NOKKEL ?? '').length < 20 || !gitt) return false;
  const h = (s: string) => crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  const [a, b] = await Promise.all([h(gitt), h(env.ADMIN_NOKKEL!)]);
  return crypto.subtle.timingSafeEqual(a, b);
}

async function admin(env: Env, req: Request, deler: string[]) {
  if (deler[0] === 'ordrer' && req.method === 'GET') {
    const [o, a] = await env.DB.batch<any>([
      env.DB.prepare("SELECT * FROM ordre WHERE status NOT IN ('AVBRUTT','OPPRETTET') ORDER BY opprettet DESC LIMIT 300"),
      env.DB.prepare('SELECT * FROM angre ORDER BY mottatt DESC LIMIT 100'),
    ]);
    return svar({ konto: await konto(env), miljo: ekte(env) ? 'produksjon' : 'test', mangler: mangler(env), epost: !!env.RESEND_API_KEY, lager: await lagerNa(env).then((l) => paaLager.map((v) => ({ id: v.id, tittel: v.tittel, antall: l[v.id] ?? 0 }))), filer: await env.DB.prepare('SELECT id, navn, opprettet FROM printfil WHERE nr = 0').all<{ id: string; navn: string; opprettet: string }>().then(({ results: r }) => alleFiler.map((f) => ({ navn: '', opprettet: '', ...r.find((x) => x.id === f.id), ...f }))), angre: a.results, ordrer: o.results.map((x: Ordre) => ({ ...x, linjer: JSON.parse(x.linjer).map((l: Linje) => { const v = varer.find((q) => q.id === l.id), id = v && !egen(v) ? printfil(v, l.valg) : undefined; return { ...l, ...(l.skiltId && v && { fil: v.kart ? 'geojson' : v.modell ? 'modell' : '3mf' }), ...(id && { printfil: id }) }; }), kunde: JSON.parse(x.kunde || '{}') })) });
  }
  if (deler[0] === 'printfil' && req.method === 'GET') {
    const f = await hentPrintfil(env, deler[1] ?? '');
    if (!f) throw new Feil(404, 'Filen er ikke lastet opp.');
    return svar(f);
  }
  if (deler[0] === 'skilt' && req.method === 'GET') {
    const s = await env.DB.prepare('SELECT vare, utforming, fil, bilde FROM skilt WHERE id = ?').bind(deler[1] ?? '').first<{ vare: string; utforming: string; fil: string; bilde: string }>();
    if (!s) throw new Feil(404, 'Fant ikke skiltet.');
    if (varer.find((v) => v.id === s.vare)?.status) {
      const d = JSON.parse(s.utforming) as Statusskilt, fl = panelfarger(d), g = await hentPrintfil(env, `${s.vare}.${d.vinkel ?? 'skra'}`);
      if (g) try { s.fil = samle3mf(s.fil, g.data, fl.includes('Grå') ? fl.indexOf('Grå') + 1 : fl.length + 1); } catch (e) { console.error(e); }
    }
    return svar({ fil: s.fil, bilde: s.bilde });
  }
  if (deler[0] === 'modell' && req.method === 'GET') {
    // Uten nummer: navn og antall biter. Med nummer: biten selv.
    if (deler[2] === undefined) {
      const s = await env.DB.prepare('SELECT utforming FROM skilt WHERE id = ?').bind(deler[1] ?? '').first<{ utforming: string }>();
      if (!s) throw new Feil(404, 'Fant ikke modellen.');
      const m = JSON.parse(s.utforming) as Modell;
      return svar({ navn: m.navn + (m.zip ? '.zip' : ''), biter: m.biter, lenke: m.lenke });
    }
    const f = await env.DB.prepare('SELECT data FROM modellfil WHERE id = ? AND nr = ?').bind(deler[1], Number(deler[2])).first<{ data: string }>();
    if (!f) throw new Feil(404, 'Filen er slettet. Modellfiler slettes 90 dager etter bestilling.');
    return svar(f);
  }
  if (req.method !== 'POST') throw new Feil(404, 'Finnes ikke.');
  const k = await req.json<any>();
  if (deler[0] === 'angre') {
    await env.DB.prepare('UPDATE angre SET ferdig = 1 WHERE id = ?').bind(Number(deler[1])).run();
    return svar({ ok: true });
  }
  if (deler[0] === 'printfil') {
    const id = deler[1] ?? '', nr = Number(deler[2]);
    if (!alleFiler.some((f) => f.id === id)) throw new Feil(404, 'Fant ikke varen.');
    if (k.slett) { await env.DB.prepare('DELETE FROM printfil WHERE id = ?').bind(id).run(); return svar({ ok: true }); }
    const navn = String(k.navn ?? '').replace(/[^\p{L}\p{N} ._()-]/gu, '').slice(0, 100);
    if (!/\.3mf$/i.test(navn)) throw new Feil(400, 'Filen må være en 3MF.');
    if (!Number.isInteger(k.biter) || k.biter < 1 || k.biter > 8 || !Number.isInteger(nr) || nr < 0 || nr >= k.biter) throw new Feil(400, 'Filen er for stor. Den kan være på inntil 8 MB.');
    if (typeof k.data !== 'string' || !k.data || k.data.length > BIT || k.data.length % 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(k.data) || (!nr && !k.data.startsWith('UEsDB'))) throw new Feil(400, 'Filen kunne ikke leses.');
    await env.DB.batch([...(nr ? [] : [env.DB.prepare('DELETE FROM printfil WHERE id = ?').bind(id)]), env.DB.prepare('INSERT OR REPLACE INTO printfil (id, nr, biter, navn, opprettet, data) VALUES (?,?,?,?,?,?)').bind(id, nr, k.biter, navn, na(), k.data)]);
    return svar({ ok: true });
  }
  if (deler[0] === 'lager') {
    if (![k.antall, k.fra].every((n) => Number.isInteger(n) && Math.abs(n) <= 9999)) throw new Feil(400, 'Skriv antallet som et helt tall.');
    // «fra» er tallet du så på skjermen. Er det solgt noe imens, må du se på nytt.
    const r = await env.DB.prepare('UPDATE lager SET antall = ? WHERE id = ? AND antall = ?').bind(k.antall, deler[1] ?? '', k.fra).run();
    if (!r.meta.changes) throw new Feil(409, 'Lageret er endret siden du åpnet siden. Last den på nytt og prøv igjen.');
    return svar({ ok: true });
  }
  if (deler[0] === 'konto') {
    const t = String(k.konto ?? '').replace(/[\s.]/g, ''), vekt = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
    // Siste siffer i norske kontonumre er et kontrollsiffer
    if (!/^\d{11}$/.test(t) || (11 - (vekt.reduce((sum, v, i) => sum + v * Number(t[i]), 0) % 11)) % 11 !== Number(t[10])) throw new Feil(400, 'Kontonummeret er ikke gyldig. Det skal ha 11 siffer.');
    await env.DB.prepare("INSERT OR REPLACE INTO innstilling (navn, verdi) VALUES ('konto', ?)").bind(`${t.slice(0, 4)} ${t.slice(4, 6)} ${t.slice(6)}`).run();
    return svar({ ok: true });
  }
  if (deler[0] === 'slett-kansellerte') {
    // Bare ordrene du så på skjermen. Ordrer med fakturanummer blir liggende, for de hører til regnskapet
    const refs = Array.isArray(k.refs) ? k.refs.filter((r: unknown): r is string => typeof r === 'string').slice(0, 300) : [];
    const hvilke = "SELECT ref FROM ordre WHERE status = 'KANSELLERT' AND fakturanr IS NULL AND trukket = 0 AND ref IN (SELECT value FROM json_each(?))", liste = JSON.stringify(refs);
    const r = await env.DB.batch([env.DB.prepare(`DELETE FROM skilt WHERE ref IN (${hvilke})`).bind(liste), env.DB.prepare(`DELETE FROM ordre WHERE ref IN (${hvilke})`).bind(liste)]);
    return svar({ ok: true, slettet: r[1].meta.changes });
  }
  const o = await finn(env, deler[1] ?? '');
  if (deler[0] !== 'ordre' || !o) throw new Feil(404, 'Fant ikke ordren.');
  if (o.miljo !== (ekte(env) ? 'produksjon' : 'test')) throw new Feil(409, `Ordren ble laget i ${o.miljo} og kan ikke endres nå.`);
  const kunde = JSON.parse(o.kunde || '{}');
  const hilsen = () => `\n\nOrdre ${o.ref}\n${varetekst(o)}\n\nHilsen\n${selger()}`;
  let sendt = false;
  if (k.handling === 'klar' && o.status === 'RESERVERT') {
    sendt = await epost(env, kunde.epost, `Ordre ${o.ref} er klar til henting`, `Hei ${kunde.navn}!\n\nBestillingen er klar til henting. Svar på denne e-posten for å avtale tid.${hilsen()}`, `${o.ref}-klar`);
  } else if (k.handling === 'fullfor' && o.status === 'RESERVERT' && medFaktura(o)) {
    const kontonr = await konto(env);
    if (!kontonr) throw new Feil(400, 'Lagre kontonummeret lenger ned på siden først.');
    // Fortløpende nummer, satt i samme setning som status, så to fakturaer aldri får samme
    const u = await env.DB.prepare("UPDATE ordre SET status = 'FULLFORT', fakturadato = ?, fakturanr = (SELECT COALESCE(MAX(fakturanr), 1000) + 1 FROM ordre) WHERE ref = ? AND status = 'RESERVERT'").bind(na(), o.ref).run();
    if (!u.meta.changes) throw new Feil(409, 'Fakturaen er allerede laget.');
    const f = (await finn(env, o.ref))!, sporing = String(k.sporing ?? '').trim().slice(0, 100);
    sendt = await epost(env, kunde.epost, `Faktura ${f.fakturanr} fra ${butikk.selger}`,
      `Hei ${kunde.navn}!\n\n${f.levering === 'post' ? `Pakken er sendt.${sporing ? ` Sporingsnummer: ${sporing}.` : ''}` : 'Takk for at du hentet varen.'} Her er fakturaen.\n\nFAKTURA\n${fakturalinjer(f, kontonr).join('\n')}\n\nTil:\n${kunde.navn}\n${kunde.adresse}\n\nOrdre ${f.ref}\n${varetekst(f)}\n\n${butikk.mva ? '' : 'Selgeren er ikke registrert i Merverdiavgiftsregisteret, så beløpet er uten mva.\n\n'}Hilsen\n${selger()}`, `${f.ref}-faktura`);
  } else if (k.handling === 'betalt' && medFaktura(o) && o.status === 'FULLFORT' && !o.trukket) {
    await env.DB.prepare('UPDATE ordre SET trukket = varesum + frakt WHERE ref = ? AND trukket = 0').bind(o.ref).run();
    return svar({ ok: true });
  } else if (k.handling === 'krediter' && medFaktura(o) && o.status === 'FULLFORT' && !o.trukket) {
    await env.DB.prepare("UPDATE ordre SET status = 'KANSELLERT' WHERE ref = ?").bind(o.ref).run();
    sendt = await epost(env, kunde.epost, `Kreditnota for faktura ${o.fakturanr}`, `Hei ${kunde.navn}!\n\nFaktura ${o.fakturanr} på ${kr(o.varesum + o.frakt)} er kreditert. Du skal ikke betale den.\n\nKreditnota: ${o.fakturanr}-K\nDato: ${dato(na())}\n\nOrdre ${o.ref}\n\nHilsen\n${selger()}`, `${o.ref}-kreditnota`);
  } else if (k.handling === 'fullfor' && o.status === 'RESERVERT') {
    const belop = vedHenting(o) ? o.varesum : o.reservert;
    if (!vedHenting(o)) await vipps.trekk(env, o.ref, o.reservert);
    await env.DB.prepare("UPDATE ordre SET status = 'FULLFORT', trukket = ? WHERE ref = ?").bind(belop, o.ref).run();
    o.status = 'FULLFORT';
    const sporing = String(k.sporing ?? '').trim().slice(0, 100);
    sendt = await epost(env, kunde.epost, o.levering === 'post' ? `Ordre ${o.ref} er sendt` : `Takk for handelen, ordre ${o.ref}`,
      `Hei ${kunde.navn}!\n\n${o.levering === 'post' ? `Pakken er sendt.${sporing ? ` Sporingsnummer: ${sporing}` : ''}` : 'Varen er hentet.'} ${kr(belop)} er ${vedHenting(o) ? 'betalt' : 'trukket i Vipps'}.${hilsen()}`, `${o.ref}-fullfort`);
  } else if (k.handling === 'kanseller' && o.status === 'RESERVERT') {
    if (medVipps(o)) await vipps.kanseller(env, o.ref);
    await env.DB.batch([
      ...(JSON.parse(o.linjer) as Linje[]).filter((l) => l.lages !== undefined).map((l) => env.DB.prepare("UPDATE lager SET antall = antall + ? WHERE id = ? AND EXISTS (SELECT 1 FROM ordre WHERE ref = ? AND status = 'RESERVERT')").bind(l.antall, fraLager(l), o.ref)),
      env.DB.prepare("UPDATE ordre SET status = 'KANSELLERT' WHERE ref = ?").bind(o.ref),
    ]);
    o.status = 'KANSELLERT';
    sendt = await epost(env, kunde.epost, `Ordre ${o.ref} er kansellert`, `Hei ${kunde.navn}!\n\nBestillingen er kansellert${!medVipps(o) ? '' : ', og reservasjonen i Vipps er slettet'}. Du er ikke belastet.${hilsen()}`, `${o.ref}-kansellert`);
  } else if (k.handling === 'refunder' && o.trukket > o.refundert) {
    const ore = Number(k.ore);
    if (!Number.isInteger(ore) || ore < 100 || ore > o.trukket - o.refundert) throw new Feil(400, `Beløpet må være mellom 1 kr og ${kr(o.trukket - o.refundert)}.`);
    if (medVipps(o)) await vipps.refunder(env, o.ref, ore, o.refundert); // uten Vipps betaler vi tilbake selv, og registrerer det her
    const ny = o.refundert + ore;
    await env.DB.prepare('UPDATE ordre SET refundert = ?, status = ? WHERE ref = ?').bind(ny, ny === o.trukket ? 'REFUNDERT' : o.status, o.ref).run();
    sendt = await epost(env, kunde.epost, `Tilbakebetaling for ordre ${o.ref}`, `Hei ${kunde.navn}!\n\n${kr(ore)} er betalt tilbake${medVipps(o) ? ' i Vipps' : ''}.${hilsen()}`, `${o.ref}-ref-${ny}`);
  } else throw new Feil(409, 'Dette kan ikke gjøres med ordren nå.');
  return svar({ ok: true, sendt });
}

export default {
  async fetch(req, env, ctx): Promise<Response> {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/api/')) return env_assets(env, req);
    const deler = url.pathname.slice(5).split('/').filter(Boolean);
    try {
      if (req.method === 'POST') {
        // Bare våre egne sider kan sende inn noe
        if (req.headers.get('Origin') !== url.origin) throw new Feil(403, 'Ikke tillatt.');
        if (Number(req.headers.get('Content-Length') ?? 0) > (deler[0] === 'skilt' || deler[1] === 'printfil' ? 1_900_000 : deler[1] === 'rediger' ? 30_000_000 : 50_000)) throw new Feil(413, 'For mye innhold.');
      }
      if (deler[0] === 'butikk') return svar({ apen: !mangler(env).length, test: !ekte(env), vipps: vippsKlar(env), solgt: await solgte(env).catch((e) => { console.error(e); return []; }), lager: await lagerNa(env).then((l) => Object.fromEntries(Object.entries(l).map(([id, n]) => [id, Math.max(0, n)]))).catch((e) => { console.error(e); return {}; }) });
      const ip = req.headers.get('CF-Connecting-IP') ?? '';
      const stopp = async (navn: string) => { if (env.SPERRE && !(await env.SPERRE.limit({ key: navn + ip })).success) throw new Feil(429, 'For mange forsøk. Vent et minutt.'); };
      if (deler[0] === 'kontakt' && req.method === 'GET') return svar({ apen: !!env.RESEND_API_KEY, robotsperre: robotsperre(env) });
      if (deler[0] === 'kontakt' && req.method === 'POST') { await stopp('kontakt'); return svar(await kontakt(env, await req.json(), ip)); }
      if (deler[0] === 'admin') {
        if (!(await erAdmin(env, req))) { await stopp('admin'); throw new Feil(401, 'Feil nøkkel.'); }
        if (deler[1] === 'rediger') return svar(await rediger(env, req, deler[2] ?? '', data.bygget));
        await database(env);
        return await admin(env, req, deler.slice(1));
      }
      await database(env);
      if (deler[0] === 'ordre' && req.method === 'POST' && !deler[1]) { await stopp('ordre'); return svar(await nyOrdre(env, await req.json(), url.origin, (p) => ctx.waitUntil(p))); }
      if (deler[0] === 'skilt' && req.method === 'POST' && !deler[1]) { await stopp('skilt'); return svar(await nyttSkilt(env, await req.json())); }
      if (deler[0] === 'skilt' && req.method === 'POST' && deler.length === 3) return svar(await nyBit(env, deler[1], Number(deler[2]), await req.text()));
      if (deler[0] === 'angre' && req.method === 'POST') { await stopp('angre'); return svar(await angre(env, await req.json())); }
      if (deler[0] === 'ordre' && deler[1] && req.method === 'GET') {
        let o = await finn(env, deler[1]);
        if (!o) throw new Feil(404, 'Fant ikke ordren.');
        o = await oppdater(env, o, (p) => ctx.waitUntil(p)).catch((e) => { console.error(e); return o!; });
        // Ingen personopplysninger her, siden adressen kan deles
        return svar({ ref: o.ref, status: o.status, levering: o.levering, betaling: o.betaling, linjer: JSON.parse(o.linjer).map(({ notat, skiltId, filament, ramme, lages, lagerId, ...l }: Linje) => l), frakt: o.frakt, sum: o.varesum + o.frakt, refundert: o.refundert, ...(medFaktura(o) && o.fakturanr && { betalt: o.trukket > 0, faktura: fakturalinjer(o, await konto(env)) }) });
      }
      throw new Feil(404, 'Finnes ikke.');
    } catch (e) {
      if (e instanceof Feil || e instanceof Avvist) return svar({ feil: e.message }, e.status);
      if (e instanceof SyntaxError) return svar({ feil: 'Ugyldig innhold.' }, 400);
      console.error(e);
      return svar({ feil: deler[0] === 'admin' && e instanceof Error ? e.message : 'Noe gikk galt. Prøv igjen.' }, 500);
    }
  },

  // Hvert femte minutt: avklar betalinger der kunden ikke kom tilbake til siden, send e-post som feilet, og slett avbrutte ordrer
  async scheduled(_hendelse, env) {
    await database(env);
    const miljo = ekte(env) ? 'produksjon' : 'test';
    const { results } = await env.DB.prepare("SELECT * FROM ordre WHERE status = 'OPPRETTET' AND miljo = ? AND opprettet < ? ORDER BY opprettet LIMIT 15").bind(miljo, new Date(Date.now() - 60_000).toISOString()).all<Ordre>();
    for (const o of results) {
      await oppdater(env, o).catch(async (e) => {
        console.error(o.ref, e);
        // Betalingen ble aldri opprettet hos Vipps
        if (/svarte 404/.test(String(e)) && Date.parse(o.opprettet) < Date.now() - 3_600_000) await env.DB.prepare("UPDATE ordre SET status = 'AVBRUTT' WHERE ref = ?").bind(o.ref).run();
      });
    }
    if (env.RESEND_API_KEY) {
      const u = await env.DB.prepare("SELECT * FROM ordre WHERE status = 'RESERVERT' AND epost_sendt = 0 AND opprettet > ? LIMIT 5").bind(new Date(Date.now() - 20 * 3_600_000).toISOString()).all<Ordre>();
      for (const o of u.results) await ordreEpost(env, o).catch((e) => console.error(e));
    }
    // Skilt som aldri ble bestilt, og skilt fra avbrutte betalinger
    await env.DB.prepare("DELETE FROM skilt WHERE opprettet < ? AND (ref IS NULL OR ref IN (SELECT ref FROM ordre WHERE status = 'AVBRUTT'))").bind(new Date(Date.now() - 86_400_000).toISOString()).run();
    await env.DB.prepare('DELETE FROM modellfil WHERE id NOT IN (SELECT id FROM skilt) OR opprettet < ?').bind(new Date(Date.now() - 90 * 86_400_000).toISOString()).run();
    await env.DB.prepare("DELETE FROM ordre WHERE status = 'AVBRUTT' AND opprettet < ?").bind(new Date(Date.now() - 30 * 86_400_000).toISOString()).run();
  },
} satisfies ExportedHandler<Env>;

const env_assets = (env: any, req: Request): Promise<Response> => env.ASSETS.fetch(req);
