import type { MetadataRoute } from "next";

/** Web app manifest: saved to the home screen, the game opens full screen with no browser bars. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Groundside",
    short_name: "Groundside",
    description: "An async, multiple-choice adventure for you and up to three friends.",
    start_url: "/",
    display: "standalone",
    background_color: "#c4c1ba",
    theme_color: "#c4c1ba",
    orientation: "portrait",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
