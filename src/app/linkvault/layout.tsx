import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "LinkVault — Bookmarks & Ideas",
  description:
    "Personal bookmark and quick-idea saver supporting URLs, titles, notes, custom tags, instant search, tag filter chips, and one-tap launch.",
  manifest: "/manifests/linkvault.webmanifest",
  icons: {
    icon: "/icons/linkvault.svg",
    apple: "/icons/linkvault.svg",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "LinkVault",
  },
};

export const viewport: Viewport = {
  themeColor: "#0284C7",
};

export default function LinkVaultLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
