export interface GalleryItem {
  id: string;
  title: string;
  category: 'sport' | 'portrett' | 'drone' | 'annet' | 'astro';
  imageUrl: string;
  watermark?: string;
  aspectRatio?: 'vertical' | 'horizontal' | 'square';
}

export interface SiteData {
  meta: {
    siteName: string;
    foretak: string;
    orgNr: string;
    updatedDate: string;
    phone: string;
    email: string;
    instagramUrl: string;
    asplanViakUrl: string;
    googleFormUrl: string;
    externalCarouselUrl: string;
    externalGalleryUrl: string;
  };
  navigation: Array<{ id: string; label: string }>;
  start: {
    headingLine1: string;
    headingLine2: string;
    headingLine3Prefix: string;
    linkText: string;
    headingLine3Suffix: string;
    carouselImages: Array<{
      id: string;
      url: string;
      caption: string;
      category: string;
    }>;
  };
  om: {
    title: string;
    photographerImage: string;
    paragraphs: string[];
  };
  produkter: {
    title: string;
    studioImage: string;
    oppdragTitle: string;
    oppdragList: string[];
    slikJobberJegTitle: string;
    slikJobberJegParagraphs: string[];
    enkeltbilderTitle: string;
    enkeltbilderParagraphs: string[];
    droneNote: string;
  };
  galleri: {
    title: string;
    categories: Array<{ id: string; label: string; count: number }>;
    items: GalleryItem[];
  };
  priser: {
    title: string;
    highlightImage: string;
    hourlyRateTitle: string;
    hourlyRate: string;
    exampleTitle: string;
    exampleDescription: string;
    exampleBreakdown: string[];
    exampleTotal: string;
    deliveryNote: string;
    guaranteeTitle: string;
    guaranteeText: string;
  };
  kontakt: {
    title: string;
    subtitle: string;
    phone: string;
    email: string;
    googleFormEmbedUrl: string;
  };
}

export const siteData: SiteData = {
  meta: {
    siteName: "laviso.no",
    foretak: "SÆTERBØ FOTO",
    orgNr: "933 287 343",
    updatedDate: "09.08.2026",
    phone: "957 29 641",
    email: "svein.saterbo@gmail.com",
    instagramUrl: "https://www.instagram.com/laviso.no",
    asplanviakUrl: "https://www.asplanviak.no",
    googleFormUrl: "https://docs.google.com/forms/d/e/1FAIpQLSc4I0ZsNqjToKkiStzKrmHB_a6s7f46DZf-_mnzUuXAgd1tww/viewform?usp=header",
    externalCarouselUrl: "https://sveinsa.github.io/Laviso-galleri-forside/",
    externalGalleryUrl: "https://sveinsa.github.io/Galleri/",
  },
  navigation: [
    { id: "start", label: "Start" },
    { id: "om", label: "Om" },
    { id: "produkter", label: "Produkter" },
    { id: "galleri", label: "Galleri" },
    { id: "priser", label: "Priser" },
    { id: "kontakt", label: "Kontakt" },
  ],
  start: {
    headingLine1: "Behov for sportsfotograf på Byåsen/Trondheim?",
    headingLine2: "Sport, portrett, konfirmant, eller kanskje sporty konfirmant?",
    headingLine3Prefix: "Ta kontakt med Svein via ",
    linkText: "kontaktskjema",
    headingLine3Suffix: " eller mobil 957 29 641",
    carouselImages: [
      {
        id: "c1",
        url: "https://images.unsplash.com/photo-1544197150-b99a580bb7a8?q=80&w=1200&auto=format&fit=crop",
        caption: "Sporty konfirmant på terrengsykkel i Nilsbyen",
        category: "Sport & Action"
      },
      {
        id: "c2",
        url: "https://images.unsplash.com/photo-1517649763962-0c623266ddc0?q=80&w=1200&auto=format&fit=crop",
        caption: "Idrettsarrangement i Trondheim",
        category: "Sport & Action"
      },
      {
        id: "c3",
        url: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=1200&auto=format&fit=crop",
        caption: "Utendørs portrettfotografering på Byåsen",
        category: "Portrett"
      },
      {
        id: "c4",
        url: "https://images.unsplash.com/photo-1508614589041-895b88991e3e?q=80&w=1200&auto=format&fit=crop",
        caption: "Astrofotografering av stjernehimmelen",
        category: "Astro"
      },
      {
        id: "c5",
        url: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?q=80&w=1200&auto=format&fit=crop",
        caption: "Luftfoto og droneopptak",
        category: "Drone"
      }
    ]
  },
  om: {
    title: "Om",
    photographerImage: "https://images.unsplash.com/photo-1552168324-d612d77725e3?q=80&w=800&auto=format&fit=crop",
    paragraphs: [
      "Jeg heter Svein Sæterbø og bor med flokken min på Byåsen i Trondheim. Etter mange år som ivrig amatørfotograf etablerte jeg eget foretak for å kunne ta på meg oppdrag som fotograf.",
      "Typiske jobber så langt har vært sportsfoto, portrettfoto og innholdsproduksjon for arrangementer. Astrofoto har jeg også brukt mye tid på. De siste årene har jeg levert tusenvis av bilder som frivillig fotograf til idretten i Trondheim.",
      "Jeg har også lang erfaring som dronefotograf. Som ingeniør i Asplan Viak har jeg fagansvaret for ca. 30 dronepiloter rundt omkring i landet. Jeg har selv brukt drone i yrkessammenheng siden 2015, både til foto, film og mapping."
    ]
  },
  produkter: {
    title: "Produkter og tjenester",
    studioImage: "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?q=80&w=800&auto=format&fit=crop",
    oppdragTitle: "Aktuelle oppdrag kan typisk være:",
    oppdragList: [
      "Sportsfoto",
      "Portrett (konfirmant, familie, foto av kidsa, lagfoto osv.)",
      "Dronefoto* (foto og film av f.eks. idrettsarrangementer, boliger, byggeplasser osv.)",
      "Prosjekt (bygg, samferdsel og infrastruktur)",
      "Film (arrangementer, prosjekter)"
    ],
    slikJobberJegTitle: "Slik jobber jeg:",
    slikJobberJegParagraphs: [
      "Jeg selger i utgangspunktet ikke enkeltbilder, men en helhetlig løsning på oppdraget. Før fotografering eller filming blir vi enige om et budsjett eller en fastpris basert på antatt tidsbruk.",
      "Jeg setter ingen begrensning på antall filer eller minutter med film du som kunde får levert. Tilgang til de digitale filene inngår alltid i prisen for oppdraget."
    ],
    enkeltbilderTitle: "Enkeltbilder og print:",
    enkeltbilderParagraphs: [
      "Det er også mulig å avtale rettigheter til å bruke enkeltbilder du finner på hjemmesiden eller andre steder. Ta bare kontakt dersom dette er aktuelt.",
      "Jeg kan også hjelpe deg med print av bilder hos en lokal leverandør her i Trondheim."
    ],
    droneNote: "*Dronefoto utføres inntil videre gjennom Asplan Viak AS"
  },
  galleri: {
    title: "Galleri",
    categories: [
      { id: "alle", label: "Alle", count: 37 },
      { id: "sport", label: "Sport & action", count: 12 },
      { id: "portrett", label: "Portrett", count: 8 },
      { id: "drone", label: "Drone", count: 8 },
      { id: "annet", label: "Annet", count: 3 },
      { id: "astro", label: "Astro", count: 6 },
    ],
    items: [
      {
        id: "g1",
        title: "Konfirmant i grønn bunad i skogen",
        category: "portrett",
        imageUrl: "https://images.unsplash.com/photo-1609151162377-794faf68b02f?q=80&w=800&auto=format&fit=crop",
        watermark: "laviso.no",
        aspectRatio: "vertical"
      },
      {
        id: "g2",
        title: "Konfirmant i blå festdrakt ved trestamme",
        category: "portrett",
        imageUrl: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=800&auto=format&fit=crop",
        watermark: "laviso.no",
        aspectRatio: "vertical"
      },
      {
        id: "g3",
        title: "Svevende terrengsyklist over hoppet i Nilsbyen",
        category: "sport",
        imageUrl: "https://images.unsplash.com/photo-1544197150-b99a580bb7a8?q=80&w=800&auto=format&fit=crop",
        watermark: "laviso.no",
        aspectRatio: "vertical"
      },
      {
        id: "g4",
        title: "Svart-hvitt skogssti portrett",
        category: "portrett",
        imageUrl: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?q=80&w=800&auto=format&fit=crop",
        watermark: "laviso.no",
        aspectRatio: "vertical"
      },
      {
        id: "g5",
        title: "Syklist på bakhjulet gjennom skogen",
        category: "sport",
        imageUrl: "https://images.unsplash.com/photo-1517649763962-0c623266ddc0?q=80&w=800&auto=format&fit=crop",
        watermark: "laviso.no",
        aspectRatio: "vertical"
      },
      {
        id: "g6",
        title: "Kveldslys over Byåsen idrettspark",
        category: "drone",
        imageUrl: "https://images.unsplash.com/photo-1508614589041-895b88991e3e?q=80&w=800&auto=format&fit=crop",
        watermark: "laviso.no",
        aspectRatio: "horizontal"
      },
      {
        id: "g7",
        title: "Melkeveien over trøndersk landskap",
        category: "astro",
        imageUrl: "https://images.unsplash.com/photo-1519681393784-d120267933ba?q=80&w=800&auto=format&fit=crop",
        watermark: "laviso.no",
        aspectRatio: "horizontal"
      },
      {
        id: "g8",
        title: "Nordlys og stjerner på nattehimmelen",
        category: "astro",
        imageUrl: "https://images.unsplash.com/photo-1531306728370-e2ebd9d7bb99?q=80&w=800&auto=format&fit=crop",
        watermark: "laviso.no",
        aspectRatio: "horizontal"
      },
      {
        id: "g9",
        title: "Luftfoto av idrettsanlegg og Granåsen",
        category: "drone",
        imageUrl: "https://images.unsplash.com/photo-1473968512647-3e447244af8f?q=80&w=800&auto=format&fit=crop",
        watermark: "laviso.no",
        aspectRatio: "horizontal"
      },
      {
        id: "g10",
        title: "Spurt i terrengritt",
        category: "sport",
        imageUrl: "https://images.unsplash.com/photo-1511994298241-608e28f14fde?q=80&w=800&auto=format&fit=crop",
        watermark: "laviso.no",
        aspectRatio: "horizontal"
      },
      {
        id: "g11",
        title: "Fotostudio med katt og lysutstyr",
        category: "annet",
        imageUrl: "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?q=80&w=800&auto=format&fit=crop",
        watermark: "laviso.no",
        aspectRatio: "horizontal"
      },
      {
        id: "g12",
        title: "Nattens stjernehimmel i Bymarka",
        category: "astro",
        imageUrl: "https://images.unsplash.com/photo-1506703719100-a0f3a48c0f86?q=80&w=800&auto=format&fit=crop",
        watermark: "laviso.no",
        aspectRatio: "vertical"
      }
    ]
  },
  priser: {
    title: "Priser",
    highlightImage: "https://images.unsplash.com/photo-1544197150-b99a580bb7a8?q=80&w=800&auto=format&fit=crop",
    hourlyRateTitle: "Timepris:",
    hourlyRate: "Kr 1 300,- inkl. mva.",
    exampleTitle: "Priseksempel:",
    exampleDescription: "Vi avtaler fotografering av konfirmanten din som gjerne vil ha et motiv der han svever (i dress eller bunad) på sykkel over hoppet i Nilsbyen:",
    exampleBreakdown: [
      "Rigging og fotografering: 2 timer",
      "Etterbehandling og klargjøring: 2 timer"
    ],
    exampleTotal: "Totalt: 4 timer å kr 1 300,- = kr 5 200,-*",
    deliveryNote: "I dette tilfellet vil du typisk få levert 5–10 høyoppløselige JPG-filer til fri egenbruk.",
    guaranteeTitle: "*Fornøydgaranti",
    guaranteeText: "Jeg leverer kun bilder du er strålende fornøyd med – er du ikke fornøyd, koster det deg ingenting."
  },
  kontakt: {
    title: "Kontaktskjema",
    subtitle: "Fyll ut kontaktskjema, så hører du fra meg om kort tid",
    phone: "957 29 641",
    email: "svein.saterbo@gmail.com",
    googleFormEmbedUrl: "https://docs.google.com/forms/d/e/1FAIpQLSc4I0ZsNqjToKkiStzKrmHB_a6s7f46DZf-_mnzUuXAgd1tww/viewform?embedded=true"
  }
};
