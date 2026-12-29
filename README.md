# laviso.no

Nettsiden til SÆTERBØ FOTO & PRINT.

## Endre siden

Åpne [redigeringssiden](https://sveinsa.github.io/Laviso_hjemmeside/rediger/) og lagre den som bokmerke.

| Hva | Hvor | Når det vises |
|---|---|---|
| Tekster, priser, bilder og Aktuelt | [Pages CMS](https://app.pagescms.org/github/sveinsa/Laviso_hjemmeside/main), logg inn med GitHub | Et par minutter |
| Galleriet | [Google Drive](https://drive.google.com/drive/folders/1LoRK6yGPm88XWR5ZUlUjNpBZ1i5XXcam). Hver undermappe er en kategori | Med en gang |
| Utvalgte bilder øverst | Mappen «Forside» i samme Drive-mappe | Med en gang |

Store bilder krympes automatisk når siden bygges. Alle endringer lagres i historikken på GitHub og kan angres der.
Testpostene under Aktuelt forsvinner når den første ekte posten er lagt inn.

## For utviklere

- `content/`: alt innhold. `.pages.yml` beskriver skjemaene i Pages CMS.
- `src/`: designet (React, Tailwind, Vite). `npm install`, deretter `npm run dev`.
- Alt som havner på `main`, bygges og publiseres av `.github/workflows/deploy.yml`.
- Den tidligere versjonen med samme layout som Google Sites ligger i historikken: `648cecb`.
