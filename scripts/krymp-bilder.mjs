// Krymper store bilder i det ferdige bygget, så siden er rask selv om bildene lastes opp rett fra kamera eller mobil.
import { readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import sharp from 'sharp';

const mappe = 'dist/bilder';
for (const fil of await readdir(mappe, { recursive: true })) {
  const sti = join(mappe, fil);
  const type = { '.jpg': 'jpeg', '.jpeg': 'jpeg', '.png': 'png', '.webp': 'webp' }[extname(fil).toLowerCase()];
  if (!type || (await stat(sti)).size < 500_000) continue;
  try {
    const ut = await sharp(await readFile(sti)).rotate().resize({ width: 2000, height: 2000, fit: 'inside', withoutEnlargement: true })[type]({ quality: 82 }).toBuffer();
    await writeFile(sti, ut);
    console.log(`${fil}: ${Math.round(ut.length / 1024)} kB`);
  } catch (feil) {
    console.warn(`${fil} ble ikke krympet: ${feil.message}`);
  }
}
