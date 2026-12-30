// Henter fra OpenStreetMap. Svarer ikke den ene serveren innen sju sekunder, spørres den andre også, og første svar brukes.
const SERVERE = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];

export function overpass(data: string, signal: AbortSignal): Promise<any[]> {
  const a = new AbortController(), slutt = setTimeout(() => a.abort(), 25_000), stopp = () => a.abort(); signal.addEventListener('abort', stopp);
  const spor = async (url: string) => {
    const r = await fetch(url, { method: 'POST', signal: a.signal, body: new URLSearchParams({ data }) }), s = r.ok ? await r.json() : null;
    if (!s?.elements || (s.remark && !s.elements.length)) throw new Error('OpenStreetMap svarer ikke');
    return s.elements as any[];
  };
  const forste = spor(SERVERE[0]);
  const andre = Promise.race([forste.then(() => false, () => true), new Promise<boolean>((ok) => setTimeout(() => ok(true), 7_000))]).then(async (trengs) => {
    if (!trengs) throw new Error('ikke nødvendig');
    try { return await spor(SERVERE[1]); } catch (e) { if (a.signal.aborted) throw e; await new Promise((ok) => setTimeout(ok, 3_000)); return spor(SERVERE[1]); }
  });
  return Promise.any([forste, andre]).finally(() => { clearTimeout(slutt); a.abort(); signal.removeEventListener('abort', stopp); });
}
