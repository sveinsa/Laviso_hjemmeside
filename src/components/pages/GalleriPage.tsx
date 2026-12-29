import { galleri } from '../../config/siteData';

// Galleriet henter bildene fra Google Drive. Nye bilder der dukker opp her av seg selv.
export function GalleriPage() {
  return (
    <>
      <h1 className="sr-only">Galleri</h1>
      <iframe src={galleri.alle} title="Bildegalleri" allow="fullscreen" className="block w-full h-[calc(100svh-4.5rem)] border-0" />
    </>
  );
}
