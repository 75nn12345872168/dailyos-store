import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "QuickVoice — Voice Notes",
  description:
    "Record voice notes with live waveforms, transcribe via Web Speech API or OpenAI Whisper, and organize bullet-point action items offline.",
  manifest: "/manifests/quickvoice.webmanifest",
  icons: {
    icon: "/icons/quickvoice.svg",
    apple: "/icons/quickvoice.svg",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "QuickVoice",
  },
};

export const viewport: Viewport = {
  themeColor: "#E11D48",
};

export default function QuickVoiceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
