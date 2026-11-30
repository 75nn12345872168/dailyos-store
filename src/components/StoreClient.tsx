"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Download,
  Languages,
  Moon,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
  WifiOff,
  X,
} from "lucide-react";
import { APP_CATEGORIES, DAILYOS_APPS, type AppCategory } from "@/lib/apps";
import { interpolate } from "@/lib/i18n";
import { useTheme } from "./ThemeProvider";
import { useLanguage } from "./LanguageProvider";
import { usePwa } from "./PwaProvider";

export function StoreClient() {
  const { theme, toggleTheme } = useTheme();
  const { lang, toggleLang, t } = useLanguage();
  const { isStandalone, triggerInstall } = usePwa();
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<"All" | AppCategory>("All");
  const [todayLabel, setTodayLabel] = useState<string>(t.common.today);

  useEffect(() => {
    try {
      const formatted = new Intl.DateTimeFormat(t.localeTag, {
        weekday: "long",
        month: "short",
        day: "numeric",
      }).format(new Date());
      setTodayLabel(lang === "en" ? formatted.toUpperCase() : formatted);
    } catch {
      setTodayLabel(t.common.today);
    }
  }, [lang, t.localeTag, t.common.today]);

  const featuredApp = useMemo(
    () => DAILYOS_APPS.find((a) => a.featured) || DAILYOS_APPS[0],
    []
  );
  const featuredCopy = t.apps[featuredApp.id];

  const filteredApps = useMemo(() => {
    const q = query.trim().toLowerCase();
    return DAILYOS_APPS.filter((app) => {
      const matchesCat =
        selectedCategory === "All" || app.category === selectedCategory;
      if (!matchesCat) return false;
      if (!q) return true;
      const localized = t.apps[app.id];
      const catLabel = t.categories[app.category].toLowerCase();
      return (
        app.name.toLowerCase().includes(q) ||
        localized.name.toLowerCase().includes(q) ||
        localized.tagline.toLowerCase().includes(q) ||
        localized.description.toLowerCase().includes(q) ||
        app.tagline.toLowerCase().includes(q) ||
        app.description.toLowerCase().includes(q) ||
        app.category.toLowerCase().includes(q) ||
        catLabel.includes(q) ||
        app.keywords.some((kw) => kw.toLowerCase().includes(q)) ||
        localized.keywords.some((kw) => kw.toLowerCase().includes(q))
      );
    });
  }, [query, selectedCategory, t]);

  const showHero = query.trim() === "" && selectedCategory === "All";

  return (
    <div className="min-h-screen pb-20">
      {/* Top translucent navigation bar */}
      <header className="glass-bar sticky top-0 z-40 border-b border-zinc-200/70 dark:border-zinc-800/80">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <img
              src="/icons/dailyos.svg"
              alt="DailyOS Store icon"
              className="h-8 w-8 rounded-[9px] shadow-sm"
            />
            <span className="text-sm font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
              {t.store.brandName}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-zinc-100 px-3 text-xs font-bold text-zinc-700 transition hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
              aria-label={t.langToggleTitle}
              title={t.langToggleTitle}
            >
              <Languages className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
              <span>{lang === "ar" ? "عربي / EN" : "EN / عربي"}</span>
            </button>
            {!isStandalone && (
              <button
                type="button"
                onClick={() => triggerInstall(t.store.brandName)}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-indigo-600/10 px-3.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-600/20 dark:bg-indigo-400/15 dark:text-indigo-300 dark:hover:bg-indigo-400/25"
              >
                <Download className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t.common.installStore}</span>
              </button>
            )}
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-zinc-100 text-zinc-700 transition hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
              aria-label={theme === "dark" ? t.common.toggleThemeLight : t.common.toggleThemeDark}
              title={theme === "dark" ? t.common.toggleThemeLight : t.common.toggleThemeDark}
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pt-6 sm:px-6 sm:pt-8">
        {/* App Store Large Title Header */}
        <section className="mb-6 text-start">
          <p className="text-xs font-bold tracking-wider text-zinc-500 dark:text-zinc-400">
            {todayLabel}
          </p>
          <div className="mt-1 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="text-4xl font-extrabold tracking-tight text-zinc-950 dark:text-white sm:text-5xl">
                {t.store.brandName}
              </h1>
              <p className="mt-1.5 text-sm text-zinc-500 dark:text-zinc-400 sm:text-base">
                {t.store.heroLead}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-zinc-500 dark:text-zinc-400">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-zinc-200/70 px-3 py-1 dark:bg-zinc-800/80">
                <WifiOff className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                {t.store.worksOffline}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-zinc-200/70 px-3 py-1 dark:bg-zinc-800/80">
                <ShieldCheck className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                {t.store.localDataOnly}
              </span>
            </div>
          </div>
        </section>

        {/* Instant Search Bar */}
        <section className="mb-4">
          <div className="relative">
            <Search className="pointer-events-none absolute start-4 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.store.searchPlaceholder}
              aria-label={t.store.searchAria}
              className="w-full rounded-2xl border border-zinc-200/90 bg-white py-3.5 pe-11 ps-11 text-sm text-zinc-900 shadow-sm placeholder:text-zinc-400 transition focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/15 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-indigo-400"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute end-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                aria-label={t.store.clearSearch}
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </section>

        {/* Category Filter Chips */}
        <section className="mb-7 flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          {APP_CATEGORIES.map((category) => {
            const active = selectedCategory === category;
            const count =
              category === "All"
                ? DAILYOS_APPS.length
                : DAILYOS_APPS.filter((a) => a.category === category).length;
            return (
              <button
                key={category}
                type="button"
                onClick={() => setSelectedCategory(category)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition ${
                  active
                    ? "bg-zinc-950 text-white shadow-sm dark:bg-white dark:text-zinc-950"
                    : "border border-zinc-200/90 bg-white text-zinc-600 hover:border-zinc-300 hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-zinc-700 dark:hover:text-white"
                }`}
              >
                <span>{t.categories[category]}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                    active
                      ? "bg-white/20 text-white dark:bg-zinc-900/15 dark:text-zinc-900"
                      : "bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </section>

        {/* Featured Hero Card */}
        {showHero && (
          <section className="mb-9">
            <div className="relative overflow-hidden rounded-[32px] bg-gradient-to-br from-rose-500 via-pink-600 to-indigo-700 p-6 text-start text-white shadow-xl shadow-rose-500/15 sm:p-8">
              <div className="pointer-events-none absolute -end-14 -top-14 h-56 w-56 rounded-full bg-white/15 blur-2xl" />
              <div className="pointer-events-none absolute -bottom-20 start-1/3 h-64 w-64 rounded-full bg-amber-300/20 blur-3xl" />

              <div className="relative z-10 flex flex-col justify-between gap-6 md:flex-row md:items-end">
                <div className="max-w-xl">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-[11px] font-bold tracking-wider backdrop-blur-md">
                    <Sparkles className="h-3.5 w-3.5" />
                    {t.store.featuredBadge}
                  </span>

                  <h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">
                    {t.store.featuredHeadline}
                  </h2>
                  <p className="mt-2.5 text-sm leading-relaxed text-white/85 sm:text-base">
                    {featuredCopy.description}
                  </p>

                  <div className="mt-4 flex flex-wrap gap-2">
                    {featuredCopy.highlights.map((item) => (
                      <span
                        key={item}
                        className="rounded-full bg-black/20 px-3 py-1 text-xs font-medium text-white/95 backdrop-blur-sm"
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Bottom App Strip inside Hero */}
                <div className="flex shrink-0 items-center justify-between gap-4 rounded-2xl bg-black/25 p-3.5 backdrop-blur-md md:min-w-[280px]">
                  <div className="flex items-center gap-3">
                    <img
                      src={featuredApp.icon}
                      alt={`${featuredCopy.name} icon`}
                      className="h-14 w-14 rounded-2xl shadow-md ring-1 ring-white/20"
                    />
                    <div>
                      <p className="text-base font-bold leading-tight">{featuredCopy.name}</p>
                      <p className="text-xs text-white/75">{featuredCopy.tagline}</p>
                      <p className="mt-0.5 text-[10px] font-semibold tracking-wider text-white/60">
                        {t.categories[featuredApp.category]} · v{featuredApp.version}
                      </p>
                    </div>
                  </div>
                  <Link
                    href={featuredApp.route}
                    className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-5 py-2 text-xs font-extrabold tracking-wider text-rose-600 shadow-sm transition hover:scale-[1.03] hover:bg-rose-50 active:scale-[0.98]"
                  >
                    {t.store.openButton}
                  </Link>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Apps Directory */}
        <section>
          <div className="mb-4 flex items-center justify-between">
            <div className="text-start">
              <h2 className="text-xl font-bold tracking-tight text-zinc-950 dark:text-white">
                {selectedCategory === "All" && !query
                  ? t.store.allAppsTitle
                  : interpolate(t.store.categoryAppsTitle, {
                      category: t.categories[selectedCategory],
                    })}
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {filteredApps.length === 1
                  ? t.store.appsCountOne
                  : interpolate(t.store.appsCountMany, { count: filteredApps.length })}
              </p>
            </div>
            {(query || selectedCategory !== "All") && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setSelectedCategory("All");
                }}
                className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
              >
                {t.common.resetFilters}
              </button>
            )}
          </div>

          {filteredApps.length === 0 ? (
            <div className="app-card flex flex-col items-center justify-center px-6 py-16 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-zinc-100 text-zinc-400 dark:bg-zinc-800">
                <Search className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-zinc-900 dark:text-zinc-100">
                {interpolate(t.store.noMatchTitle, { query })}
              </h3>
              <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                {t.store.noMatchSubtitle}
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setSelectedCategory("All");
                }}
                className="mt-4 rounded-full bg-zinc-900 px-4 py-2 text-xs font-semibold text-white dark:bg-white dark:text-zinc-900"
              >
                {t.store.showAllApps}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {filteredApps.map((app) => {
                const copy = t.apps[app.id];
                return (
                  <article
                    key={app.id}
                    className="app-card group relative flex flex-col justify-between p-5 text-start transition duration-200 hover:-translate-y-0.5 hover:border-zinc-300 hover:shadow-md dark:hover:border-zinc-700"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3.5">
                        <div className="flex min-w-0 items-center gap-3.5">
                          <Link href={app.route} className="shrink-0">
                            <img
                              src={app.icon}
                              alt={`${copy.name} icon`}
                              className="h-16 w-16 rounded-[18px] shadow-md ring-1 ring-black/5 transition duration-200 group-hover:scale-[1.03] dark:ring-white/10"
                            />
                          </Link>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Link
                                href={app.route}
                                className="truncate text-lg font-bold tracking-tight text-zinc-950 hover:underline dark:text-white"
                              >
                                {copy.name}
                              </Link>
                              <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                                {t.categories[app.category]}
                              </span>
                            </div>
                            <p className="mt-0.5 truncate text-xs font-medium text-zinc-500 dark:text-zinc-400">
                              {copy.tagline}
                            </p>
                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                                {t.common.offlinePwa}
                              </span>
                              {app.supportsOpenAI && (
                                <span className="inline-flex items-center gap-1 rounded-md bg-indigo-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700 dark:text-indigo-300">
                                  <Sparkles className="h-2.5 w-2.5" />
                                  {t.store.optionalOpenAI}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <Link
                          href={app.route}
                          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-indigo-600/10 px-4 py-1.5 text-xs font-extrabold tracking-wider text-indigo-600 transition hover:bg-indigo-600 hover:text-white active:scale-95 dark:bg-indigo-400/15 dark:text-indigo-300 dark:hover:bg-indigo-500 dark:hover:text-white"
                        >
                          {t.store.openButton}
                        </Link>
                      </div>

                      <p className="mt-4 text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">
                        {copy.description}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-zinc-100 pt-3.5 text-xs text-zinc-400 dark:border-zinc-800/80 dark:text-zinc-500">
                      <span dir="ltr" className="font-mono text-[11px]">
                        {app.route}
                      </span>
                      <Link
                        href={app.route}
                        className={`inline-flex items-center gap-1 font-semibold transition ${app.accentText} hover:opacity-80`}
                      >
                        {t.store.launchApp}
                        <ArrowUpRight className="h-3.5 w-3.5 rtl:-scale-x-100" />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Standalone PWA Installability Banner */}
        <section className="mt-10">
          <div className="app-card flex flex-col items-start justify-between gap-4 p-6 text-start sm:flex-row sm:items-center">
            <div className="flex items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-indigo-600/10 text-indigo-600 dark:bg-indigo-400/15 dark:text-indigo-400">
                <Smartphone className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
                  {t.store.installBannerTitle}
                </h3>
                <p className="mt-0.5 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                  {t.store.installBannerBody}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => triggerInstall(t.store.brandName)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-zinc-950 px-4 py-2 text-xs font-semibold text-white transition hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
            >
              <Download className="h-3.5 w-3.5" />
              {t.common.installGuide}
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
