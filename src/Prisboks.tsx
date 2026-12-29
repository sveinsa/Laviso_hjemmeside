import { kr } from '../delt/butikk';

/** Prisberegningen kunden ser før varen legges i handlekurven */
export function Prisboks({ deler, frakt, til }: { deler: [string, number][]; frakt: number; til: string[] }) {
  return (
    <section aria-label="Prisberegning" className="mt-8 rounded-md border border-[#3a3d38] bg-[#22251f] p-5">
      <h2 className="text-white text-xl tracking-normal">Prisberegning</h2>
      <dl className="mt-3 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5">
        {deler.map(([t, o]) => <div key={t} className="contents"><dt>{t}</dt><dd className="text-right tabular-nums">{kr(o)}</dd></div>)}
        <dt className="mt-2 pt-2.5 border-t border-[#3a3d38] font-semibold text-white">Sum</dt>
        <dd className="mt-2 pt-2.5 border-t border-[#3a3d38] text-right font-semibold text-white tabular-nums" aria-live="polite">{kr(deler.reduce((s, [, o]) => s + o, 0))}</dd>
      </dl>
      <p className="mt-2 text-[15px]">Sending i posten koster {kr(frakt)} i tillegg. Henting er gratis.</p>
      {til.length > 0 && <ul className="mt-3 grid gap-1.5 text-[15px] list-disc pl-5">{til.map((t) => <li key={t}>{t}</li>)}</ul>}
    </section>
  );
}
