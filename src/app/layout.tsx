import type { Metadata, Viewport } from "next";
import { LocaleProvider } from '@/i18n/locale-provider';
import { directionOf } from '@/i18n/locales';
import { getLocale, getMessages, getTranslations } from 'next-intl/server';
import { headers } from "next/headers";
import { SITE_HEADER } from "@/site/paths";
import Script from "next/script";
import "./globals.css";
import { ThemeProvider } from "@/hooks/use-theme";
import { ThemedToaster } from "@/components/themed-toaster";
import { DEFAULT_MODE, MODE_STORAGE_KEY, MODES } from "@/lib/themes";
import { AppDirection } from "@/components/layout/app-direction";
import { BRAND_NAME } from "@/components/brand";


export async function generateMetadata(): Promise<Metadata> {
  // The website describes each of its pages itself.
  if ((await headers()).has(SITE_HEADER)) return metadata;
  const t = await getTranslations("Metadata");
  return {
    ...metadata,
    description: t("description"),
  };
}

const metadata: Metadata = {
  title: {
    default: BRAND_NAME,
    template: `%s · ${BRAND_NAME}`,
  },
  robots: {
    index: false,
    follow: false,
  },
  icons: {
    icon: [{ url: "/icon" }],
    apple: [{ url: "/apple-icon" }],
  },
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
};

export const viewport: Viewport = {
  themeColor: "#eceff3",
  // The keyboard shrinks the page instead of covering the message box.
  interactiveWidget: "resizes-content",
};

// Runs before first paint so a saved dark mode never flashes light.
const THEME_BOOT_SCRIPT = `
(function(){
  var d = document.documentElement;
  try {
    var saved = localStorage.getItem(${JSON.stringify(MODE_STORAGE_KEY)});
    if (${JSON.stringify(MODES)}.indexOf(saved) !== -1) d.dataset.mode = saved;
  } catch (_e) {}
})();
`;

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getLocale();
  const messages = await getMessages();

  return (
    <html
      lang={locale}
      dir={directionOf(locale)}
      data-mode={DEFAULT_MODE}
      className={"h-full antialiased"}
      // The script below may change data-mode before React takes over.
      suppressHydrationWarning
    >
      <head>
        <Script
          id="theme-boot"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }}
        />
      </head>
      <body className="min-h-full font-sans">
        <LocaleProvider messages={messages} locale={locale}>
          <AppDirection direction={directionOf(locale)}>
            <ThemeProvider>
              {children}
              <ThemedToaster />
            </ThemeProvider>
          </AppDirection>
        </LocaleProvider>
      </body>
    </html>
  );
}
