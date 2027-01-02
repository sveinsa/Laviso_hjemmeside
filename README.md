# laviso.no

Nettsiden til SÆTERBØ FOTO & PRINT.

## Endre siden

Åpne [redigeringssiden](https://laviso.no/rediger/) og lagre den som bokmerke.

| Hva | Hvor | Når det vises |
|---|---|---|
| Tekster, priser, bilder og Aktuelt | [Pages CMS](https://app.pagescms.org/github/sveinsa/Laviso_hjemmeside/main), logg inn med GitHub | Et par minutter |
| Galleriet | [Google Drive](https://drive.google.com/drive/folders/1LoRK6yGPm88XWR5ZUlUjNpBZ1i5XXcam). Hver undermappe er en kategori | Med en gang |
| Utvalgte bilder øverst | Mappen «Forside» i samme Drive-mappe | Med en gang |

Store bilder krympes automatisk når siden bygges. Alle endringer lagres i historikken på GitHub og kan angres der.
Testpostene under Aktuelt forsvinner når den første ekte posten er lagt inn.

Bruksanvisning med flytskjema ligger på [laviso.no/admin](https://laviso.no/admin/#bruksanvisning). Teksten er i `src/Bruksanvisning.tsx`, og skal endres når admin eller ordrelisten endres.

## Nettbutikken

Butikken ligger på `/shop` og vilkårene på `/shop/vilkar`. Varer, porto og vilkår endres i Pages CMS. Ordrene ligger på `/ordrer`.
GitHub Pages viser bare en forhåndsvisning. Handel krever at siden kjører på Cloudflare med disse hemmelighetene (Workers > laviso > Settings > Variables and Secrets):

| Navn | Innhold |
|---|---|
| `VIPPS_CLIENT_ID`, `VIPPS_CLIENT_SECRET`, `VIPPS_SUBSCRIPTION_KEY`, `VIPPS_MSN` | Nøklene fra Vipps-portalen |
| `VIPPS_MILJO` | `test` eller `produksjon`. Uten verdi brukes test |
| `ADMIN_NOKKEL` | Et langt passord til ordrelisten, minst 20 tegn |
| `RESEND_API_KEY`, `MAIL_FRA` | E-post til kunder, for eksempel `laviso.no <ordre@laviso.no>` |
| `TURNSTILE_SECRET` | Robotsperre i kontaktskjemaet, Secret key fra Cloudflare > Turnstile. Uten den er sperren av. Den offentlige nøkkelen står i `wrangler.jsonc` |

Legg aldri nøklene i koden eller i Pages CMS. Eksempelvarer kan bare kjøpes i testmodus. `/ordrer` viser hva som mangler før butikken kan åpne.
Cloudflare: Build command `npm run build`, Deploy command `npx wrangler deploy`.

## For utviklere

- `content/`: alt innhold. `.pages.yml` beskriver skjemaene i Pages CMS.
- `delt/butikk.ts`: prisregler som siden og serveren deler. `worker/`: serveren på Cloudflare (ordrer, Vipps, e-post).
- `src/`: designet (React, Tailwind, Vite). `npm install`, deretter `npm run dev`.
- Alt som havner på `main`, bygges og publiseres av `.github/workflows/deploy.yml`.
- Den tidligere versjonen med samme layout som Google Sites ligger i historikken: `648cecb`.
