export type AppCategory = "Productivity" | "Finance" | "Lifestyle" | "Utilities";

export interface DailyOSApp {
  id: string;
  name: string;
  route: string;
  category: AppCategory;
  tagline: string;
  description: string;
  icon: string;
  manifest: string;
  themeColor: string;
  gradientFrom: string;
  gradientTo: string;
  accentBg: string;
  accentText: string;
  supportsOpenAI?: boolean;
  featured?: boolean;
  highlights: string[];
  keywords: string[];
  version: string;
  offlineReady: boolean;
}

export const APP_CATEGORIES: ("All" | AppCategory)[] = [
  "All",
  "Productivity",
  "Finance",
  "Lifestyle",
  "Utilities",
];

export const DAILYOS_APPS: DailyOSApp[] = [
  {
    id: "quickvoice",
    name: "QuickVoice",
    route: "/quickvoice",
    category: "Productivity",
    tagline: "Voice memos to crisp action items",
    description:
      "Record voice notes with live waveforms, transcribe offline via Web Speech API or OpenAI Whisper, and automatically organize bullet-point action items.",
    icon: "/icons/quickvoice.svg",
    manifest: "/manifests/quickvoice.webmanifest",
    themeColor: "#E11D48",
    gradientFrom: "from-rose-500",
    gradientTo: "to-pink-600",
    accentBg: "bg-rose-500",
    accentText: "text-rose-600 dark:text-rose-400",
    supportsOpenAI: true,
    featured: true,
    highlights: [
      "MediaRecorder + Web Speech live fallback",
      "Optional OpenAI Whisper & smart bullets",
      "Checkable action items saved offline",
    ],
    keywords: ["voice", "audio", "recorder", "transcribe", "whisper", "notes", "memo", "speech"],
    version: "1.4",
    offlineReady: true,
  },
  {
    id: "spendsnap",
    name: "SpendSnap",
    route: "/spendsnap",
    category: "Finance",
    tagline: "Snap receipts & track daily spend",
    description:
      "Log daily expenses in seconds with smart auto-categorization, optional OpenAI Vision receipt scanning, and a clean monthly spending summary chart.",
    icon: "/icons/spendsnap.svg",
    manifest: "/manifests/spendsnap.webmanifest",
    themeColor: "#10B981",
    gradientFrom: "from-emerald-500",
    gradientTo: "to-teal-600",
    accentBg: "bg-emerald-500",
    accentText: "text-emerald-600 dark:text-emerald-400",
    supportsOpenAI: true,
    highlights: [
      "Instant manual entry & auto-categories",
      "Optional OpenAI Vision receipt scanner",
      "Interactive monthly spending charts",
    ],
    keywords: ["expense", "money", "budget", "receipt", "finance", "spend", "chart", "vision"],
    version: "1.3",
    offlineReady: true,
  },
  {
    id: "focusblock",
    name: "FocusBlock",
    route: "/focusblock",
    category: "Productivity",
    tagline: "Deep work timer & streak keeper",
    description:
      "Minimalist Pomodoro focus timer with 25/5 and custom presets, task labels, synthesized audio completion chime, daily session log, and streak tracking.",
    icon: "/icons/focusblock.svg",
    manifest: "/manifests/focusblock.webmanifest",
    themeColor: "#EA580C",
    gradientFrom: "from-amber-500",
    gradientTo: "to-orange-600",
    accentBg: "bg-orange-500",
    accentText: "text-orange-600 dark:text-orange-400",
    highlights: [
      "25/5, 50/10, 15/3 & custom timer presets",
      "Offline synthesized harmonic bell alert",
      "Daily completed log & focus streak counter",
    ],
    keywords: ["pomodoro", "timer", "focus", "deep work", "study", "streak", "session"],
    version: "1.2",
    offlineReady: true,
  },
  {
    id: "habitgrid",
    name: "HabitGrid",
    route: "/habitgrid",
    category: "Lifestyle",
    tagline: "GitHub-style daily habit heatmaps",
    description:
      "Visualize consistency with a GitHub-style contribution heatmap for every habit, one-tap daily check-ins, custom accent colors, and current/best streaks.",
    icon: "/icons/habitgrid.svg",
    manifest: "/manifests/habitgrid.webmanifest",
    themeColor: "#7C3AED",
    gradientFrom: "from-violet-500",
    gradientTo: "to-purple-700",
    accentBg: "bg-violet-500",
    accentText: "text-violet-600 dark:text-violet-400",
    highlights: [
      "16-week GitHub-style contribution grid",
      "One-tap check-in & custom habit colors",
      "Current streak, best streak & completion stats",
    ],
    keywords: ["habit", "tracker", "heatmap", "github", "routine", "streak", "daily", "grid"],
    version: "1.5",
    offlineReady: true,
  },
  {
    id: "linkvault",
    name: "LinkVault",
    route: "/linkvault",
    category: "Utilities",
    tagline: "Bookmarks & quick ideas in one vault",
    description:
      "Save URLs, titles, notes, and custom tags into a fast offline vault with instant full-text search, tag filter chips, pinning, and one-tap launch.",
    icon: "/icons/linkvault.svg",
    manifest: "/manifests/linkvault.webmanifest",
    themeColor: "#0284C7",
    gradientFrom: "from-sky-500",
    gradientTo: "to-blue-600",
    accentBg: "bg-sky-500",
    accentText: "text-sky-600 dark:text-sky-400",
    highlights: [
      "Save URLs, notes & standalone quick ideas",
      "Instant search & interactive tag filter chips",
      "One-tap open in a new tab & pin favorites",
    ],
    keywords: ["bookmarks", "links", "ideas", "tags", "read later", "vault", "notes", "url"],
    version: "1.1",
    offlineReady: true,
  },
];

export function getAppById(id: string): DailyOSApp {
  const found = DAILYOS_APPS.find((a) => a.id === id);
  if (!found) {
    throw new Error(`Unknown DailyOS app id: ${id}`);
  }
  return found;
}
