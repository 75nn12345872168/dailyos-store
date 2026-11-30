"use client";

import React from "react";
import Link from "next/link";
import { ChevronLeft, Download, Languages, Moon, Settings, Sparkles, Sun } from "lucide-react";
import type { DailyOSApp } from "@/lib/apps";
import { useTheme } from "./ThemeProvider";
import { useLanguage } from "./LanguageProvider";
import { usePwa } from "./PwaProvider";

interface AppShellProps {
  app: DailyOSApp;
  children: React.ReactNode;
  onOpenSettings?: () => void;
  hasOpenAIKey?: boolean;
  headerRight?: React.ReactNode;
}

export function AppShell({
  app,
  children,
  onOpenSettings,
  hasOpenAIKey,
  headerRight,
}: AppShellProps) {
  const { theme, toggleTheme } = useTheme();
  const { lang, toggleLang, t } = useLanguage();
  const { isStandalone, triggerInstall } = usePwa();

  const localizedApp = t.apps[app.id];
  const localizedCategory = t.categories[app.category];

  return (
    <div className="min-h-screen pb-16">
      <header className="glass-bar sticky top-0 z-40 border-b border-zinc-200/70 dark:border-zinc-800/80">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-2 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link
              href="/"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-zinc-700 transition hover:bg-zinc-200 dark:bg-zinc-800/90 dark:text-zinc-200 dark:hover:bg-zinc-700"
              aria-label={t.common.backToStore}
              title={t.common.backToStore}
            >
              <ChevronLeft className="h-5 w-5 rtl:rotate-180" />
            </Link>

            <img
              src={app.icon}
              alt={`${localizedApp?.name || app.name} icon`}
              className="h-9 w-9 shrink-0 rounded-[10px] shadow-sm"
            />
            <div className="min-w-0 text-start">
              <div className="flex items-center gap-1.5">
                <h1 className="truncate text-base font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                  {localizedApp?.name || app.name}
                </h1>
                {app.supportsOpenAI && hasOpenAIKey && (
                  <span className="hidden items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 sm:inline-flex">
                    <Sparkles className="h-2.5 w-2.5" />
                    {t.common.aiBadge}
                  </span>
                )}
              </div>
              <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                {localizedCategory} · {t.common.offlinePwa}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {headerRight}
            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex h-9 items-center gap-1 rounded-full bg-zinc-100 px-2.5 text-xs font-bold text-zinc-700 transition hover:bg-zinc-200 dark:bg-zinc-800/90 dark:text-zinc-200 dark:hover:bg-zinc-700"
              aria-label={t.langToggleTitle}
              title={t.langToggleTitle}
            >
              <Languages className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
              <span>{lang === "ar" ? "EN" : "عربي"}</span>
            </button>
            {!isStandalone && (
              <button
                type="button"
                onClick={() => triggerInstall(localizedApp?.name || app.name)}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-zinc-100 px-3 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-200 dark:bg-zinc-800/90 dark:text-zinc-200 dark:hover:bg-zinc-700"
                title={t.common.install}
              >
                <Download className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t.common.install}</span>
              </button>
            )}
            {onOpenSettings && (
              <button
                type="button"
                onClick={onOpenSettings}
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-full bg-zinc-100 text-zinc-700 transition hover:bg-zinc-200 dark:bg-zinc-800/90 dark:text-zinc-200 dark:hover:bg-zinc-700"
                aria-label={t.common.settings}
                title={t.common.settings}
              >
                <Settings className="h-4 w-4" />
                {hasOpenAIKey && (
                  <span className="absolute end-1.5 top-1.5 h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-zinc-900" />
                )}
              </button>
            )}
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-zinc-100 text-zinc-700 transition hover:bg-zinc-200 dark:bg-zinc-800/90 dark:text-zinc-200 dark:hover:bg-zinc-700"
              aria-label={theme === "dark" ? t.common.toggleThemeLight : t.common.toggleThemeDark}
              title={theme === "dark" ? t.common.toggleThemeLight : t.common.toggleThemeDark}
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 pt-5">{children}</main>
    </div>
  );
}
