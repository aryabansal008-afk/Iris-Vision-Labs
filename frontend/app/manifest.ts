import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "IRIS, Vision Care Without Barriers",
    short_name: "IRIS",
    description: "Accessible preliminary vision screening and eye-health education.",
    start_url: "/",
    display: "standalone",
    background_color: "#212121",
    theme_color: "#212121",
    categories: ["health", "education"],
    icons: [
      { src: "/iris-app-icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
    ],
  };
}
