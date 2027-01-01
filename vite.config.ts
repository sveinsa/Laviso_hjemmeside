import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { marked } from 'marked';
import { defineConfig, type Plugin } from 'vite';
import { parse } from 'yaml';
import { readFileSync } from 'node:fs';
import { kapitler, selgerLinjer } from './delt/butikk';

/** Gjør innholdsfilene om til data ved bygging: .md blir felter + html, og lange tekster i .json tolkes som markdown i innhold.ts. */
const markdown: Plugin = {
  name: 'markdown',
  transform(kode, id) {
    if (!id.endsWith('.md')) return;
    const m = kode.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
    const data = { ...(m ? parse(m[1]) : {}), html: marked.parse(m ? m[2] : kode, { async: false, breaks: true }) };
    return { code: `export default ${JSON.stringify(data)}`, map: null };
  },
};

const mdFelter = ['merknad', 'tekst', 'ingress', 'garanti', 'eksempel', 'levering', 'pris', ...kapitler.map(([id]) => id)];
const somHtml = (v: unknown, navn = ''): unknown => {
  if (Array.isArray(v)) return v.map((x) => somHtml(x));
  if (v && typeof v === 'object') {
    const ut: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v)) {
      ut[k] = somHtml(x, k);
      if (typeof x === 'string' && mdFelter.includes(k)) ut[`${k}_html`] = marked.parse(x, { async: false, breaks: true });
    }
    return ut;
  }
  return v;
};
const innholdJson: Plugin = {
  name: 'innhold-json',
  enforce: 'pre',
  transform(kode, id) {
    if (!/\/content\/[^/]+\.json$/.test(id)) return;
    return { code: JSON.stringify(somHtml(JSON.parse(kode))), map: null };
  },
};

/** Vilkårene ligger også ferdig i HTML-en, så de kan leses uten JavaScript, for eksempel når Vipps kontrollerer siden. */
const vilkarHtml: Plugin = {
  name: 'vilkar-html',
  transformIndexHtml(html) {
    if (!html.includes('<!--VILKAR-->')) return;
    const les = (f: string) => JSON.parse(readFileSync(`content/${f}.json`, 'utf8'));
    const v = les('vilkar');
    const deler = kapitler.map(([id, navn], i) => `<h2>${i + 2}. ${navn}</h2>${marked.parse(v[id] ?? '', { async: false, breaks: true })}`).join('');
    return html.replace('<!--VILKAR-->', () => `<h1>Salgsvilkår</h1><h2>1. Parter</h2><p>Selger er:<br>${selgerLinjer(les('butikk')).join('<br>').replace(/&/g, '&amp;')}</p>${deler}`);
  },
};

// Relative adresser gjør at samme bygg virker både på
// sveinsa.github.io/Laviso_hjemmeside/ og på laviso.no.
export default defineConfig({
  base: './',
  build: { rollupOptions: { input: ['index.html', 'shop/index.html', 'shop/vilkar/index.html', 'admin/index.html'] } },
  plugins: [vilkarHtml, innholdJson, markdown, react(), tailwindcss()],
  define: {
    __BYGGET__: JSON.stringify(new Intl.DateTimeFormat('nb-NO', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Europe/Oslo' }).format(new Date())),
  },
});
