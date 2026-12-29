import { galleri } from '../../config/siteData';

// Galleriet henter bildene fra Google Drive. Nye bilder der dukker opp her av seg selv.
export function GalleriPage() {
  return (
    <main className="mx-auto w-full md:w-[83%] max-w-[1130px] pt-6">
      <h1 className="sr-only">Galleri</h1>
      <iframe src={galleri.alle} title="Bildegalleri" allow="fullscreen" className="block w-full h-[calc(100svh-80px)] border-0" />
    </main>
  );
}
