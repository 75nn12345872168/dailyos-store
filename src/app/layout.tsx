import type { Metadata, Viewport } from "next";
import { Cairo } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/ThemeProvider";
import { LanguageProvider } from "@/components/LanguageProvider";
import { PwaProvider } from "@/components/PwaProvider";

const cairo = Cairo({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-cairo",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "DailyOS Store — متجر تطبيقاتك اليومية",
    template: "%s | DailyOS",
  },
  description:
    "Your personal offline-first App Store featuring 5 standalone Progressive Web Apps: QuickVoice, SpendSnap, FocusBlock, HabitGrid, and LinkVault.",
  manifest: "/manifest.json",
  icons: {
    icon: "/icons/dailyos.svg",
    apple: "/icons/dailyos.svg",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "DailyOS Store",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F5F5F7" },
    { media: "(prefers-color-scheme: dark)", color: "#09090B" },
  ],
};

const initPreferencesScript = `
(function() {
  try {
    var savedTheme = localStorage.getItem('dailyos_theme');
    var dark = savedTheme === 'dark' || (!savedTheme && window.matchMedia('(prefers-color-scheme: dark)').matches);
    if (dark) document.documentElement.classList.add('dark');

    var savedLang = localStorage.getItem('dailyos_lang');
    var lang = (savedLang === 'en' || savedLang === 'ar') ? savedLang : 'ar';
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl" className={cairo.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: initPreferencesScript }} />
      </head>
      <body className="min-h-screen font-sans">
        <ThemeProvider>
          <LanguageProvider>
            <PwaProvider>{children}</PwaProvider>
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
