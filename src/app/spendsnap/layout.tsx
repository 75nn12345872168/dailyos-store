import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "SpendSnap — Daily Expenses",
  description:
    "Fast daily expense tracker with automatic categories, optional OpenAI Vision receipt scanning, and monthly spending charts.",
  manifest: "/manifests/spendsnap.webmanifest",
  icons: {
    icon: "/icons/spendsnap.svg",
    apple: "/icons/spendsnap.svg",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "SpendSnap",
  },
};

export const viewport: Viewport = {
  themeColor: "#10B981",
};

export default function SpendSnapLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
