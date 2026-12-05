import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "KÖK · портал смены",
    template: "%s · KÖK",
  },
  description:
    "Внутренний портал ресторана KÖK Grand View: логбук смены, задачи, объявления и передача смены.",
  applicationName: "KÖK",
  formatDetection: { telephone: false },
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "KÖK",
    statusBarStyle: "default",
  },
  // Favicon (src/app/icon.svg, favicon.ico) Next подключает сам по файлам.
  icons: {
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#eef2f6" },
    { media: "(prefers-color-scheme: dark)", color: "#0e1822" },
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
  var s = localStorage.getItem('kok-sidebar');
  if (s === 'collapsed' || s === 'expanded') {
    document.documentElement.setAttribute('data-sidebar', s);
  }
} catch (e) {}
`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ru" className="h-full" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full antialiased">{children}</body>
    </html>
  );
}
