import { kontakt, oppdatert } from '../config/siteData';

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
        <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="insta" x1="2" y1="27" x2="26" y2="1" gradientUnits="userSpaceOnUse">
              <stop stopColor="#fc0" />
              <stop offset=".22" stopColor="#ff7a00" />
              <stop offset=".5" stopColor="#ff0a1e" />
              <stop offset=".76" stopColor="#e0007a" />
              <stop offset="1" stopColor="#c800c8" />
            </linearGradient>
          </defs>
          <rect x="1.6" y="1.6" width="24.8" height="24.8" rx="6.6" stroke="url(#insta)" strokeWidth="2.6" />
          <circle cx="14" cy="14" r="5.7" stroke="url(#insta)" strokeWidth="2.6" />
          <circle cx="21.3" cy="6.7" r="1.7" fill="url(#insta)" />
        </svg>
      </a>
    </footer>
  );
}
