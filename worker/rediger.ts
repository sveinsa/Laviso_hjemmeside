// Redigering av innholdet på nettsiden fra laviso.no/admin. Hver lagring blir én endring i GitHub, og nettsiden bygges på nytt av seg selv.
import { parse, stringify } from 'yaml';
import type { Env } from './index';

const REPO = 'sveinsa/Laviso_hjemmeside';
/** Bare innhold og bilder kan endres herfra, aldri kode */
const INNHOLD = /^content\/(?:(?:aktuelt|produkter)\/[a-z0-9][a-z0-9-]{0,90}\.md|(?:forside|tjenester|omtaler|priser|print|om|kontakt|butikk|vilkar)\.json)$/;
const BILDE = /^public\/bilder\/(?:butikk\/)?[a-z0-9][a-z0-9-]{0,90}\.(?:jpg|png|webp)$/;
export class Avvist extends Error { constructor(public status: number, melding: string) { super(melding); } }

async function gh(env: Env, sti: string, kropp?: unknown, method = kropp ? 'POST' : 'GET'): Promise<any> {
  const s = await fetch(`${env.GITHUB_URL || 'https://api.github.com'}/${sti}`, {
    method, body: kropp ? JSON.stringify(kropp) : undefined,
    headers: { Authorization: `Bearer ${env.GITHUB_NOKKEL}`, 'User-Agent': 'laviso.no', Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'Content-Type': 'application/json' },
  });
  if (s.ok) return s.json();
  console.error('GitHub', s.status, sti, (await s.text()).slice(0, 300));
  if (s.status === 401) throw new Avvist(502, 'GitHub godtar ikke nøkkelen. Den kan ha gått ut. Lag en ny, og legg den inn som GITHUB_NOKKEL i Cloudflare.');
  if (s.status === 403 || s.status === 404) throw new Avvist(502, 'GitHub-nøkkelen mangler tilgang. Den må ha «Contents: Read and write» for Laviso_hjemmeside.');
  if (s.status === 409 || s.status === 422) throw new Avvist(409, 'Noe annet ble lagret samtidig. Prøv å lagre en gang til.');
  throw new Avvist(502, 'GitHub svarer ikke akkurat nå. Prøv igjen om litt.');
}

const les = (sti: string, t: string) => {
  if (sti.endsWith('.json')) return { data: JSON.parse(t), tekst: '' };
  const m = t.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  return { data: m ? parse(m[1]) ?? {} : {}, tekst: (m ? m[2] : t).trim() };
};

async function alt(env: Env) {
  const sporring = `{repository(owner:"${REPO.split('/')[0]}",name:"${REPO.split('/')[1]}"){object(expression:"main:content"){...on Tree{entries{name oid object{...on Blob{text}...on Tree{entries{name oid object{...on Blob{text}}}}}}}}}}`;
  const s = await gh(env, 'graphql', { query: sporring });
  const rot = s.data?.repository?.object?.entries;
  if (!rot) throw new Avvist(502, 'GitHub-nøkkelen mangler tilgang. Den må ha «Contents: Read and write» for Laviso_hjemmeside.');
  const ut: unknown[] = [];
  for (const e of rot) for (const f of e.object.entries ? e.object.entries.map((x: any) => ({ ...x, name: `${e.name}/${x.name}` })) : [e]) {
    const sti = `content/${f.name}`;
    if (INNHOLD.test(sti)) try { ut.push({ sti, sha: f.oid, ...les(sti, f.object.text) }); } catch (x) { console.error(sti, x); }
  }
  return ut;
}

interface Lagring { sti: string; sha: string | null; data?: Record<string, unknown>; tekst?: string; slett?: boolean; bilder?: { sti: string; data: string }[] }
async function lagre(env: Env, l: Lagring) {
  if (!INNHOLD.test(l?.sti ?? '')) throw new Avvist(400, 'Denne filen kan ikke endres her.');
  const bilder = Array.isArray(l.bilder) ? l.bilder : [], md = l.sti.endsWith('.md');
  if (bilder.length > 20 || bilder.some((b) => !BILDE.test(b?.sti ?? '') || !/^[A-Za-z0-9+/]+=*$/.test(b.data) || !/^(\/9j\/|iVBOR|UklGR)/.test(b.data))) throw new Avvist(400, 'Et av bildene kan ikke brukes. Bruk JPG, PNG eller WebP.');
  if (l.slett && !md) throw new Avvist(400, 'Denne siden kan ikke slettes.');
  let innhold = '';
  if (!l.slett) {
    if (!l.data || typeof l.data !== 'object' || Array.isArray(l.data)) throw new Avvist(400, 'Ugyldig innhold.');
    if (md && !String(l.data.tittel ?? '').trim()) throw new Avvist(400, 'Skriv en overskrift eller et navn først.');
    innhold = md ? `---\n${stringify(l.data, { lineWidth: 0 })}---\n${String(l.tekst ?? '').trim()}\n` : `${JSON.stringify(l.data, null, 2)}\n`;
    les(l.sti, innhold);
  }
  const hode = (await gh(env, `repos/${REPO}/git/ref/heads/main`)).object.sha as string;
  const mappe = l.sti.slice(0, l.sti.lastIndexOf('/'));
  const na = (await gh(env, `repos/${REPO}/git/trees/${encodeURIComponent(`${hode}:${mappe}`)}`)).tree.find((x: any) => `${mappe}/${x.path}` === l.sti)?.sha ?? null;
  if (na !== (l.sha ?? null)) throw new Avvist(409, l.sha ? 'Denne er endret et annet sted etter at du åpnet den. Kopier det du har skrevet, og last siden på nytt.' : 'Det finnes allerede en med samme navn. Velg et annet navn.');
  const commit = await gh(env, `repos/${REPO}/git/commits/${hode}`);
  const tree: unknown[] = [l.slett ? { path: l.sti, mode: '100644', type: 'blob', sha: null } : { path: l.sti, mode: '100644', type: 'blob', content: innhold }];
  for (const b of bilder) tree.push({ path: b.sti, mode: '100644', type: 'blob', sha: (await gh(env, `repos/${REPO}/git/blobs`, { content: b.data, encoding: 'base64' })).sha });
  const nytt = await gh(env, `repos/${REPO}/git/trees`, { base_tree: commit.tree.sha, tree });
  const c = await gh(env, `repos/${REPO}/git/commits`, { message: `${l.slett ? 'Slettet' : l.sha ? 'Endret' : 'Ny'}: ${String(l.data?.tittel ?? l.sti.replace(/^content\/|\.\w+$/g, '')).slice(0, 80)} (fra laviso.no/admin)`, tree: nytt.sha, parents: [hode] });
  await gh(env, `repos/${REPO}/git/refs/heads/main`, { sha: c.sha, force: false }, 'PATCH');
  const sha = l.slett ? null : (await gh(env, `repos/${REPO}/git/trees/${encodeURIComponent(`${c.sha}:${mappe}`)}`)).tree.find((x: any) => `${mappe}/${x.path}` === l.sti)?.sha;
  return { ok: true, commit: c.sha, sha };
}

export async function rediger(env: Env, req: Request, del: string, bygget: { commit: string; tid: number }): Promise<unknown> {
  if (del === 'status') return { bygget };
  if (!env.GITHUB_NOKKEL) return { mangler: true };
  if (del === 'alt' && req.method === 'GET') return { filer: await alt(env), bygget };
  if (del === 'bilder' && req.method === 'GET') {
    const t = await gh(env, `repos/${REPO}/git/trees/${encodeURIComponent('main:public/bilder')}?recursive=1`);
    return { bilder: t.tree.filter((x: any) => x.type === 'blob' && /\.(jpe?g|png|webp|gif)$/i.test(x.path)).map((x: any) => `bilder/${x.path}`) };
  }
  if (del === 'lagre' && req.method === 'POST') return lagre(env, await req.json());
  throw new Avvist(404, 'Finnes ikke.');
}
