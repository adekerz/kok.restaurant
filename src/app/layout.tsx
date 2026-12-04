import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "КÖК Логбук",
    template: "%s · КÖК Логбук",
  },
  description:
    "Электронный журнал смены ресторана КÖК Grand View: записи, задачи и передача смены.",
  applicationName: "КÖК Логбук",
  formatDetection: { telephone: false },
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "КÖК",
    statusBarStyle: "default",
  },
  icons: {
    icon: [{ url: "/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#faf9f7" },
    { media: "(prefers-color-scheme: dark)", color: "#171110" },
  ],
};

/*
 * Ставим тему до первой отрисовки, иначе при сохранённом выборе экран
 * моргает светлым. Скрипт намеренно крошечный и не падает, когда
 * localStorage недоступен (приватный режим, запрет на данные сайта).
 */
const themeScript = `
try {
  var t = localStorage.getItem('kok-theme');
  if (t === 'dark' || t === 'light') {
    document.documentElement.setAttribute('data-theme', t);
  }
} catch (e) {}
`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ru" className="h-full">
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full antialiased">{children}</body>
    </html>
  );
}
