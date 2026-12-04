import type { MetadataRoute } from "next";

/**
 * Приложение ставится на экран телефона.
 *
 * display: standalone убирает адресную строку — на смене лишние 60 px
 * экрана заметны. Офлайн не нужен: без сети логбук всё равно бесполезен,
 * поэтому service worker не заводим.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "КÖК Логбук",
    short_name: "КÖК",
    description:
      "Журнал смены ресторана КÖК Grand View: записи, задачи и передача смены.",
    lang: "ru",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#351c18",
    theme_color: "#f7f7f6",
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
