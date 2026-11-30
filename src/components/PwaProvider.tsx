"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { Download, Share, Smartphone, X } from "lucide-react";
import { useLanguage } from "./LanguageProvider";
import { interpolate } from "@/lib/i18n";

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
  prompt(): Promise<void>;
}

interface PwaContextValue {
  canInstallNative: boolean;
  isStandalone: boolean;
  triggerInstall: (appName?: string) => Promise<void>;
}

const PwaContext = createContext<PwaContextValue>({
  canInstallNative: false,
  isStandalone: false,
  triggerInstall: async () => {},
});

export function PwaProvider({ children }: { children: React.ReactNode }) {
  const { t } = useLanguage();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [guideAppName, setGuideAppName] = useState<string | null>(null);

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
    setIsStandalone(standalone);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
        // Ignore registration errors in unsupported contexts
      });
    }

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const triggerInstall = async (appName = "DailyOS") => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setDeferredPrompt(null);
      }
      return;
    }
    setGuideAppName(appName);
  };

  return (
    <PwaContext.Provider
      value={{
        canInstallNative: Boolean(deferredPrompt),
        isStandalone,
        triggerInstall,
      }}
    >
      {children}
      {guideAppName && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 backdrop-blur-sm sm:items-center"
          onClick={() => setGuideAppName(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-zinc-200 bg-white p-6 text-start shadow-2xl dark:border-zinc-800 dark:bg-zinc-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-indigo-500/10 text-indigo-600 dark:bg-indigo-400/15 dark:text-indigo-400">
                  <Smartphone className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
                    {interpolate(t.pwa.installTitle, { app: guideAppName })}
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    {t.pwa.installSubtitle}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGuideAppName(null)}
                className="rounded-full p-1.5 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                aria-label={t.common.close}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-3 text-sm text-zinc-600 dark:text-zinc-300">
              <div className="rounded-2xl bg-zinc-50 p-3.5 dark:bg-zinc-800/60">
                <p className="flex items-center gap-2 font-medium text-zinc-900 dark:text-zinc-100">
                  <Share className="h-4 w-4 shrink-0 text-sky-500" />
                  {t.pwa.iosTitle}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                  {t.pwa.iosBody}
                </p>
              </div>
              <div className="rounded-2xl bg-zinc-50 p-3.5 dark:bg-zinc-800/60">
                <p className="flex items-center gap-2 font-medium text-zinc-900 dark:text-zinc-100">
                  <Download className="h-4 w-4 shrink-0 text-emerald-500" />
                  {t.pwa.androidTitle}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                  {t.pwa.androidBody}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setGuideAppName(null)}
              className="mt-5 w-full rounded-2xl bg-zinc-900 py-2.5 text-sm font-semibold text-white transition hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
            >
              {t.common.gotIt}
            </button>
          </div>
        </div>
      )}
    </PwaContext.Provider>
  );
}

export function usePwa() {
  return useContext(PwaContext);
}
