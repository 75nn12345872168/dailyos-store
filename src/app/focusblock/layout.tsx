import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "FocusBlock — Pomodoro Timer",
  description:
    "Minimalist Pomodoro focus timer with 25/5 and custom presets, audio completion alert, daily sessions log, and streak counter.",
  manifest: "/manifests/focusblock.webmanifest",
  icons: {
    icon: "/icons/focusblock.svg",
    apple: "/icons/focusblock.svg",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "FocusBlock",
  },
};

export const viewport: Viewport = {
  themeColor: "#EA580C",
};

export default function FocusBlockLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
