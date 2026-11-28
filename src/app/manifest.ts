import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    start_url: "/",
    scope: "/",
    name: "Tibeb Passport · ጥበብ",
    short_name: "Tibeb Passport",
    display: "standalone",
    background_color: "#F4EEE2",
    theme_color: "#F4EEE2",
    icons: [
      {
        src: "/icons/tibeb-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/tibeb-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
