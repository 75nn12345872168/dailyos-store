import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "HabitGrid — Habit Tracker",
  description:
    "Daily habit tracker displaying each habit as a GitHub-style contribution heatmap grid with one-tap check-in, custom colors, and streaks.",
  manifest: "/manifests/habitgrid.webmanifest",
  icons: {
    icon: "/icons/habitgrid.svg",
    apple: "/icons/habitgrid.svg",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "HabitGrid",
  },
};

export const viewport: Viewport = {
  themeColor: "#7C3AED",
};

export default function HabitGridLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
