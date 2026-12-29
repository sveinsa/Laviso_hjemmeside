import { useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

export interface Visning { bilder: string[]; nr: number; tittel: string }

/** Viser bilder stort over siden. Lukkes med krysset, Escape eller klikk utenfor bildet. */
export function Bildevisning({ visning, sett }: { visning: Visning | null; sett: (v: Visning | null) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const sveip = useRef(0);
  const aapen = !!visning;
  useEffect(() => {
    if (!aapen) return;
    dialog.current?.showModal();
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, [aapen]);
  if (!visning) return null;
  const { bilder, nr, tittel } = visning;
  const bla = (d: number) => sett({ ...visning, nr: (nr + d + bilder.length) % bilder.length });
  const flere = bilder.length > 1;
  const knapp = 'size-12 grid place-items-center rounded-full bg-black/70 text-white hover:text-gronn cursor-pointer';
  return (
    <dialog ref={dialog} aria-label={tittel} onClose={() => sett(null)}
      onKeyDown={(e) => { if (flere && e.key === 'ArrowLeft') bla(-1); if (flere && e.key === 'ArrowRight') bla(1); }}
      onTouchStart={(e) => { sveip.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => { const d = e.changedTouches[0].clientX - sveip.current; if (flere && Math.abs(d) > 50) bla(d > 0 ? -1 : 1); }}
      onClick={(e) => { if (!(e.target as Element).closest('img, button, p')) dialog.current?.close(); }}
      className="fixed inset-0 m-0 size-full max-w-none max-h-none bg-black text-white">
      <div className="size-full flex flex-col items-center justify-center gap-4 px-3 md:px-20 py-16">
        <img src={bilder[nr]} alt={tittel} className="min-h-0 max-w-full max-h-full object-contain" />
        <p className="shrink-0 text-center">{tittel}{flere && <span className="ml-3 text-[#aaa] tabular-nums">{nr + 1} av {bilder.length}</span>}</p>
      </div>
      <button autoFocus onClick={() => dialog.current?.close()} aria-label="Lukk" className={`${knapp} absolute right-3 top-3`}><X /></button>
      {flere && <>
        <button onClick={() => bla(-1)} aria-label="Forrige bilde" className={`${knapp} absolute left-3 top-1/2 -translate-y-1/2`}><ChevronLeft /></button>
        <button onClick={() => bla(1)} aria-label="Neste bilde" className={`${knapp} absolute right-3 top-1/2 -translate-y-1/2`}><ChevronRight /></button>
      </>}
    </dialog>
  );
}
