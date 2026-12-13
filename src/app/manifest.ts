import type { MetadataRoute } from "next";

// Permite "Añadir a la pantalla de inicio" con nombre, colores e iconos de Ziater.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Ziater — La base de datos de las artes escénicas",
    short_name: "Ziater",
    description: "Obras, artistas y compañías de teatro, danza, circo e improvisación.",
    lang: "es",
    start_url: "/",
    display: "standalone",
    background_color: "#f4efe2",
    theme_color: "#f4efe2",
    icons: [
      { src: "/icono-cartel-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icono-cartel-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icono-cartel-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
