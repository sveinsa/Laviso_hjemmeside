import { kontakt, oppdatert } from '../config/siteData';
import { InstagramIkon } from './InstagramIkon';

export function Footer() {
  return (
    <footer className="pt-16 pb-7 text-center text-[12px] leading-6">
      <p className="text-[11px]">Oppdatert {oppdatert}</p>
      <p className="mt-6">
        laviso.no tilhører enkeltpersonforetak
        <br />
        SÆTERBØ FOTO &amp; PRINT
        <br />
        org. nr. 933 287 343
      </p>
      <a href={kontakt.instagram} target="_blank" rel="noopener" aria-label="Instagram" className="mt-[39px] mx-auto size-11 grid place-items-center hover:opacity-80">
        <InstagramIkon />
      </a>
    </footer>
  );
}
