// Valget mellom skrått og flatt statusskilt, likt i begge utgavene.
import { VINKLER, type Vinkel } from '../../delt/status';

/** Skiltet sett fra siden, festet på en vegg til venstre. Målene er fra konstruksjonen. */
function Snitt({ v }: { v: Vinkel }) {
  const skra = v === 'skra', d = skra ? 8.9 : 0;
  return (
    <svg viewBox="-3 -21 46 42" className="h-20 w-full" aria-hidden="true">
      <rect x="-3" y="-21" width="3" height="42" fill="currentColor" opacity=".3" />
      <g transform={skra ? 'rotate(-15 0 -16.6)' : undefined}>
        <path d={`M0 -16.6 L${-d} 16.6 L1.6 16.6 L1.6 -16.6Z`} fill="#75797d" /><rect x="1.6" y="-17" width="5" height="34" rx="1.2" fill="#9a9ea2" /><rect x="6.5" y="-8" width="2.2" height="16" rx="1.1" fill="#b4b8bb" />
      </g>
      <path d={skra ? 'M15 -2 L32 -13' : 'M12 0 L32 0'} stroke="currentColor" strokeWidth="1.2" strokeDasharray="2.4 2" /><circle cx="35" cy={skra ? -15 : 0} r="2.6" fill="none" stroke="currentColor" strokeWidth="1.2" /><circle cx="35" cy={skra ? -15 : 0} r=".9" fill="currentColor" />
    </svg>
  );
}
export function Vinkelvalg({ vinkel, sett }: { vinkel: Vinkel; sett: (v: Vinkel) => void }) {
  return (
    <fieldset className="mt-6">
      <legend className="font-semibold text-white">Skrått eller flatt</legend>
      <div className="mt-2 grid grid-cols-2 gap-2.5">
        {VINKLER.map(([x, navn, om]) => <label key={x} className={`cursor-pointer rounded-md border p-3 has-focus-visible:outline-2 outline-offset-2 outline-white ${vinkel === x ? 'border-white bg-white text-black' : 'border-[#777b73] text-white hover:border-white'}`}><input type="radio" name="vinkel" className="sr-only" checked={vinkel === x} onChange={() => sett(x)} /><Snitt v={x} /><span className="mt-2 block font-semibold">{navn}</span><span className="block text-[15px] leading-snug">{om}</span></label>)}
      </div>
    </fieldset>
  );
}
