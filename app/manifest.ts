import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ShareAja · Online Clipboard",
    short_name: "ShareAja",
    description: "Bagikan teks antar perangkat tanpa login.",
    start_url: "/",
    display: "standalone",
    background_color: "#f5f6f3",
    theme_color: "#f5f6f3",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    share_target: { action: "/", method: "GET", params: { text: "text" } },
  } as MetadataRoute.Manifest;
}
