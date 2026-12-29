import nyheter from '../nyheter.json';

export interface Post {
  id: number;
  tittel: string;
  dato: string;
  html: string;
}

export const poster = nyheter as Post[];

export const visDato = (iso: string) =>
  new Date(iso).toLocaleDateString('nb-NO', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Oslo' });

/** Vises til første nyhet er lagt inn. */
export function Print3dTips() {
  return (
    <a href="#3d-print" className="group grid sm:grid-cols-[1fr_1.4fr] gap-8 items-center">
      <img src="./bilder/terreng.svg" alt="" className="w-full" width="990" height="520" />
      <div>
        <h3 className="undertittel group-hover:text-gronn transition-colors">Nå kan du bestille 3D-print</h3>
        <p className="broed mt-3">Terrengmodeller, bymodeller, puslespill og leker, eller noe helt eget.</p>
      </div>
    </a>
  );
}
