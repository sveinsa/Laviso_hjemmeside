// Henter nyhetsposter fra GitHub Issues og lagrer dem, med bilder, før bygging.
// En post er en åpen issue skrevet av eieren av repoet, med tittel som starter med «Nyhet:».
import { mkdir, writeFile } from 'node:fs/promises';

const repo = process.env.GITHUB_REPOSITORY ?? 'sveinsa/Laviso_hjemmeside';
const eier = repo.split('/')[0];
const token = process.env.GITHUB_TOKEN;
const api = process.env.GITHUB_API_URL ?? 'https://api.github.com';

const svar = await fetch(`${api}/repos/${repo}/issues?creator=${eier}&state=open&per_page=100`, {
  headers: {
    Accept: 'application/vnd.github.full+json',
    ...(token && { Authorization: `Bearer ${token}` }),
  },
});
if (!svar.ok) throw new Error(`Kunne ikke hente nyheter: ${svar.status}`);

const endelser = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif', 'image/webp': 'webp' };
const mappe = 'public/bilder/nyheter';
await mkdir(mappe, { recursive: true });

const poster = [];
for (const sak of await svar.json()) {
  if (sak.pull_request || sak.user.login.toLowerCase() !== eier.toLowerCase() || !/^nyhet\s*:/i.test(sak.title)) continue;
  const tittel = sak.title.replace(/^nyhet\s*:\s*/i, '').trim();
  if (!tittel) continue;

  let html = sak.body_html ?? '';
  const bilder = [...new Set([...html.matchAll(/<img[^>]*\ssrc="([^"]+)"/g)].map((m) => m[1]))];
  for (const [nr, kilde] of bilder.entries()) {
    try {
      const bilde = await fetch(kilde.replaceAll('&amp;', '&'));
      const endelse = endelser[bilde.headers.get('content-type')?.split(';')[0]];
      if (!bilde.ok || !endelse) throw new Error(`svar ${bilde.status}`);
      const fil = `${sak.number}-${nr + 1}.${endelse}`;
      await writeFile(`${mappe}/${fil}`, Buffer.from(await bilde.arrayBuffer()));
      html = html.replaceAll(kilde, `./bilder/nyheter/${fil}`);
    } catch (feil) {
      console.warn(`Bilde ${nr + 1} i «${tittel}» ble ikke lagret (${feil.message})`);
    }
  }
  poster.push({ id: sak.number, tittel, dato: sak.created_at, html });
}

await writeFile('src/nyheter.json', JSON.stringify(poster, null, 2) + '\n');
console.log(`${poster.length} nyhet(er) hentet`);
