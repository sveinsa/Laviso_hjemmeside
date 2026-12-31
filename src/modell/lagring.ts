// Modellfilen ligger i nettleseren til kunden betaler. Handlekurven har bare plass til tekst.
export interface Lagret { data: Uint8Array; bilde: string }
const base = () => new Promise<IDBDatabase>((ja, nei) => { const r = indexedDB.open('laviso-modeller', 1); r.onupgradeneeded = () => r.result.createObjectStore('filer'); r.onsuccess = () => ja(r.result); r.onerror = () => nei(r.error); });
async function kjor<T>(modus: IDBTransactionMode, gjor: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await base();
  try { return await new Promise<T>((ja, nei) => { const t = d.transaction('filer', modus), r = gjor(t.objectStore('filer')); t.oncomplete = () => ja(r.result); t.onerror = t.onabort = () => nei(t.error); }); } finally { d.close(); }
}
export const lagre = (id: string, x: Lagret) => kjor('readwrite', (s) => s.put(x, id));
export const hent = (id: string) => kjor<Lagret | undefined>('readonly', (s) => s.get(id));
/** Fjerner filer som ikke lenger er i handlekurven */
export async function rydd(ider: string[]) { for (const k of await kjor('readonly', (s) => s.getAllKeys())) if (!ider.includes(String(k))) await kjor('readwrite', (s) => s.delete(k)); }
