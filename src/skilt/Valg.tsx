import type { ReactNode } from 'react';

export const ramme = 'border-[#777b73] text-white hover:border-white', valgt = 'bg-white text-black border-white';
export function Valg<T extends string>({ navn, tittel, valg, verdi, sett, vis }: { navn: string; tittel: string; valg: [T, string][]; verdi: T; sett: (v: T) => void; vis?: (v: T, n: string) => ReactNode }) {
  return (
    <fieldset className="mt-7">
      <legend className="font-semibold text-white">{tittel}</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {valg.map(([id, n]) => (
          <label key={id} className={`rounded-md border px-4 py-2 cursor-pointer has-focus-visible:outline-2 outline-offset-2 outline-white ${id === verdi ? valgt : ramme}`}>
            <input type="radio" name={navn} className="sr-only" checked={id === verdi} onChange={() => sett(id)} />{vis ? vis(id, n) : n}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
