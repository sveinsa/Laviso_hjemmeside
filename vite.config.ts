import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { marked } from 'marked';
import { defineConfig, type Plugin } from 'vite';
import { parse } from 'yaml';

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

const mdFelter = ['merknad', 'tekst', 'ingress', 'garanti', 'eksempel', 'levering', 'pris'];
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

// Relative adresser gjør at samme bygg virker både på
// sveinsa.github.io/Laviso_hjemmeside/ og på laviso.no.
export default defineConfig({
  base: './',
  plugins: [innholdJson, markdown, react(), tailwindcss()],
  define: {
    __BYGGET__: JSON.stringify(new Intl.DateTimeFormat('nb-NO', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Europe/Oslo' }).format(new Date())),
  },
});
