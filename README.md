# laviso.no

Nettsiden til SÆTERBØ FOTO & PRINT.

## Legge inn en post under Aktuelt

1. Åpne [ny nyhet](https://github.com/sveinsa/Laviso_hjemmeside/issues/new?template=nyhet.md) (virker også på mobil).
2. Skriv overskriften etter `Nyhet: ` i tittelfeltet.
3. Skriv teksten, og dra inn eller lim inn bilder.
4. Trykk **Create**. Posten er på nettsiden etter et par minutter.

Det første bildet i posten blir miniatyrbildet. Testpostene i `src/testposter.json` vises bare til den første ekte posten er lagt inn.

Rediger posten på GitHub for å endre den. Trykk **Close issue** for å ta den bort fra nettsiden.
Bare poster fra eieren av repoet, med tittel som starter med `Nyhet:`, blir vist.
Repoet er offentlig, så teksten er synlig på GitHub også etter at posten er lukket.

## Endre resten

- Tekster: `src/config/siteData.ts` og filene i `src/components/pages/`
- Bilder på Om, Produkter og Priser: `public/bilder/`
- Galleri og karusell: legg bildene i Google Drive som før

Alt som pushes til `main`, publiseres automatisk.
