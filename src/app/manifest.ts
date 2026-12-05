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
    name: "KÖK — портал смены",
    short_name: "KÖK",
    description:
      "Внутренний портал ресторана KÖK Grand View: логбук смены, задачи, объявления.",
    lang: "ru",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#1c364c",
    theme_color: "#1c364c",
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
        // Отдельный файл с запасом по краям: маска Android срезает углы.
        src: "/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
