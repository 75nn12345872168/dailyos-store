"use client";

import React, { useMemo, useState } from "react";
import {
  Bookmark,
  Check,
  Copy,
  ExternalLink,
  Globe,
  Lightbulb,
  Pin,
  Plus,
  Search,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useLanguage } from "@/components/LanguageProvider";
import { getAppById } from "@/lib/apps";
import { interpolate } from "@/lib/i18n";
import { useLocalStorage } from "@/lib/storage";

interface VaultItem {
  id: string;
  title: string;
  url: string;
  notes: string;
  tags: string[];
  pinned: boolean;
  createdAt: string;
}

const STARTER_ITEMS: VaultItem[] = [
  {
    id: "lv-1",
    title: "توثيق Next.js App Router",
    url: "https://nextjs.org/docs/app",
    notes: "مرجع سريع لبناء التخطيطات وملفات PWA وتطبيقات الويب الحديثة.",
    tags: ["برمجة", "nextjs", "مرجع"],
    pinned: true,
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
  },
  {
    id: "lv-2",
    title: "Tailwind CSS Design Tokens & Utilities",
    url: "https://tailwindcss.com/docs",
    notes: "دليل الألوان والخطوط والخصائص المنطقية لدعم العربية RTL.",
    tags: ["تصميم", "css", "برمجة"],
    pinned: false,
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 14).toISOString(),
  },
  {
    id: "lv-3",
    title: "فكرة مشروع جانبي: ملخص قراءة صباحي بدون إنترنت",
    url: "",
    notes:
      "بناء تطبيق خفيف يحوّل المقالات المحفوظة إلى ملخص صوتي صباحي لمدة 3 دقائق مع فواصل فصول.",
    tags: ["أفكار", "منتج"],
    pinned: true,
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 26).toISOString(),
  },
  {
    id: "lv-4",
    title: "Lucide Icon Library",
    url: "https://lucide.dev/icons",
    notes: "مكتبة أيقونات مفتوحة المصدر واضحة ومتناسقة لتطبيقات الجوال.",
    tags: ["تصميم", "أيقونات"],
    pinned: false,
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 48).toISOString(),
  },
];

function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function getHostname(url: string): string {
  if (!url) return "";
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function LinkVaultApp() {
  const app = getAppById("linkvault");
  const { lang, t } = useLanguage();
  const [items, setItems, hydrated] = useLocalStorage<VaultItem[]>(
    "dailyos_linkvault_items",
    STARTER_ITEMS
  );

  // Composer state
  const [showComposer, setShowComposer] = useState(false);
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [tagInput, setTagInput] = useState("");
  const [draftTags, setDraftTags] = useState<string[]>([]);

  // Filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTag, setSelectedTag] = useState<string>("All");
  const [kindFilter, setKindFilter] = useState<"all" | "links" | "ideas" | "pinned">("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const allTagsWithCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of items) {
      for (const tag of item.tags) {
        map.set(tag, (map.get(tag) || 0) + 1);
      }
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items
      .filter((item) => {
        if (kindFilter === "links" && !item.url) return false;
        if (kindFilter === "ideas" && item.url) return false;
        if (kindFilter === "pinned" && !item.pinned) return false;
        if (selectedTag !== "All" && !item.tags.includes(selectedTag)) return false;
        if (!q) return true;
        return (
          item.title.toLowerCase().includes(q) ||
          item.url.toLowerCase().includes(q) ||
          item.notes.toLowerCase().includes(q) ||
          item.tags.some((tg) => tg.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [items, kindFilter, selectedTag, searchQuery]);

  const commitDraftTag = (raw: string) => {
    const pieces = raw
      .split(/[,،]/)
      .map((s) => s.trim().toLowerCase().replace(/^#/, ""))
      .filter(Boolean);
    if (pieces.length === 0) return;
    setDraftTags((prev) => Array.from(new Set([...prev, ...pieces])).slice(0, 8));
    setTagInput("");
  };

  const handleSaveItem = (e: React.FormEvent) => {
    e.preventDefault();
    const normalizedUrl = normalizeUrl(url);
    const derivedTitle = title.trim() || (normalizedUrl ? getHostname(normalizedUrl) : "");
    if (!derivedTitle) return;

    const extraTags = tagInput
      .split(/[,،]/)
      .map((s) => s.trim().toLowerCase().replace(/^#/, ""))
      .filter(Boolean);
    const mergedTags = Array.from(new Set([...draftTags, ...extraTags])).slice(0, 8);

    const defaultTag = normalizedUrl
      ? lang === "ar"
        ? "رابط"
        : "bookmark"
      : lang === "ar"
        ? "فكرة"
        : "idea";

    const newItem: VaultItem = {
      id: `lv-${Date.now()}`,
      title: derivedTitle,
      url: normalizedUrl,
      notes: notes.trim(),
      tags: mergedTags.length > 0 ? mergedTags : [defaultTag],
      pinned: false,
      createdAt: new Date().toISOString(),
    };

    setItems((prev) => [newItem, ...prev]);
    setTitle("");
    setUrl("");
    setNotes("");
    setTagInput("");
    setDraftTags([]);
    setShowComposer(false);
  };

  const togglePin = (id: string) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, pinned: !item.pinned } : item))
    );
  };

  const deleteItem = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const copyItem = async (item: VaultItem) => {
    const content = item.url || `${item.title}\n${item.notes}`;
    try {
      await navigator.clipboard.writeText(content);
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // ignore
    }
  };

  const countLabel = !hydrated
    ? interpolate(t.linkvault.itemMany, { count: 0 })
    : filteredItems.length === 1
      ? t.linkvault.itemOne
      : interpolate(t.linkvault.itemMany, { count: filteredItems.length });

  return (
    <AppShell
      app={app}
      headerRight={
        <button
          type="button"
          onClick={() => setShowComposer((prev) => !prev)}
          className="inline-flex h-9 items-center gap-1 rounded-full bg-sky-600 px-3.5 text-xs font-bold text-white shadow-sm transition hover:bg-sky-700"
        >
          {showComposer ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
          <span>{showComposer ? t.common.close : t.linkvault.saveItem}</span>
        </button>
      }
    >
      {/* Quick Save Composer */}
      {showComposer ? (
        <section className="app-card mb-5 p-5 text-start sm:p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-zinc-950 dark:text-white">
                {t.linkvault.composerTitle}
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {t.linkvault.composerSubtitle}
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveItem} className="mt-4 space-y-3.5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="lv-title"
                  className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400"
                >
                  {t.linkvault.titleLabel}
                </label>
                <input
                  id="lv-title"
                  type="text"
                  required={!url.trim()}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t.linkvault.titlePlaceholder}
                  className="mt-1 w-full rounded-2xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-sky-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                />
              </div>

              <div>
                <label
                  htmlFor="lv-url"
                  className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400"
                >
                  {t.linkvault.urlLabel}
                </label>
                <input
                  id="lv-url"
                  type="text"
                  dir="ltr"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder={t.linkvault.urlPlaceholder}
                  className="mt-1 w-full rounded-2xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-sky-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="lv-notes"
                className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400"
              >
                {t.linkvault.notesLabel}
              </label>
              <textarea
                id="lv-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t.linkvault.notesPlaceholder}
                className="mt-1 w-full rounded-2xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-sky-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>

            <div>
              <label
                htmlFor="lv-tags"
                className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400"
              >
                {t.linkvault.tagsLabel}
              </label>
              <div className="mt-1 flex flex-wrap items-center gap-1.5 rounded-2xl border border-zinc-200 bg-zinc-50 px-3 py-2 focus-within:border-sky-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-sky-500/20 dark:border-zinc-700 dark:bg-zinc-950">
                {draftTags.map((tg) => (
                  <span
                    key={tg}
                    className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2.5 py-0.5 text-xs font-semibold text-sky-700 dark:text-sky-300"
                  >
                    #{tg}
                    <button
                      type="button"
                      onClick={() => setDraftTags((prev) => prev.filter((x) => x !== tg))}
                      aria-label={`${t.common.delete} ${tg}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
                <input
                  id="lv-tags"
                  type="text"
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === "," || e.key === "،") {
                      e.preventDefault();
                      commitDraftTag(tagInput);
                    }
                  }}
                  placeholder={
                    draftTags.length === 0
                      ? t.linkvault.tagsPlaceholderFirst
                      : t.linkvault.tagsPlaceholderMore
                  }
                  className="min-w-[120px] flex-1 bg-transparent text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none dark:text-zinc-100"
                />
              </div>

              {allTagsWithCounts.length > 0 && (
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-semibold text-zinc-400">
                    {t.linkvault.quickPick}
                  </span>
                  {allTagsWithCounts.slice(0, 6).map(([tagName]) => (
                    <button
                      key={tagName}
                      type="button"
                      onClick={() =>
                        setDraftTags((prev) =>
                          prev.includes(tagName) ? prev : [...prev, tagName].slice(0, 8)
                        )
                      }
                      className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11px] font-medium text-zinc-600 transition hover:bg-sky-500/15 hover:text-sky-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:text-sky-300"
                    >
                      +{tagName}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowComposer(false)}
                className="rounded-xl px-4 py-2 text-xs font-semibold text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-5 py-2 text-xs font-bold text-white transition hover:bg-sky-700"
              >
                <Bookmark className="h-3.5 w-3.5" />
                {t.linkvault.saveToVault}
              </button>
            </div>
          </form>
        </section>
      ) : (
        <section className="mb-4">
          <button
            type="button"
            onClick={() => setShowComposer(true)}
            className="app-card flex w-full items-center justify-between px-4 py-3.5 text-start transition hover:border-sky-300 dark:hover:border-sky-700"
          >
            <span className="flex items-center gap-2.5 text-sm text-zinc-500 dark:text-zinc-400">
              <Plus className="h-4 w-4 text-sky-500" />
              {t.linkvault.quickAddPrompt}
            </span>
            <span className="rounded-full bg-sky-500/10 px-3 py-1 text-xs font-bold text-sky-600 dark:text-sky-400">
              {t.linkvault.quickAddBadge}
            </span>
          </button>
        </section>
      )}

      {/* Instant Search Bar & Kind Filter */}
      <section className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute start-4 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.linkvault.searchPlaceholder}
            aria-label={t.linkvault.searchAria}
            className="w-full rounded-2xl border border-zinc-200 bg-white py-3 pe-10 ps-11 text-sm text-zinc-900 shadow-sm placeholder:text-zinc-400 focus:border-sky-500 focus:outline-none focus:ring-4 focus:ring-sky-500/15 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute end-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              aria-label={t.common.clear}
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Type Filter + Count */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-full bg-white p-1 shadow-sm ring-1 ring-zinc-200/80 dark:bg-zinc-900 dark:ring-zinc-800">
            {(["all", "links", "ideas", "pinned"] as const).map((tabId) => (
              <button
                key={tabId}
                type="button"
                onClick={() => setKindFilter(tabId)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                  kindFilter === tabId
                    ? "bg-zinc-950 text-white dark:bg-white dark:text-zinc-950"
                    : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
                }`}
              >
                {t.linkvault.tabs[tabId]}
              </button>
            ))}
          </div>

          <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            {countLabel}
          </span>
        </div>

        {/* Horizontal Tag Filter Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          <button
            type="button"
            onClick={() => setSelectedTag("All")}
            className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              selectedTag === "All"
                ? "bg-sky-600 text-white shadow-sm"
                : "bg-white text-zinc-600 ring-1 ring-zinc-200 hover:bg-zinc-50 dark:bg-zinc-900 dark:text-zinc-300 dark:ring-zinc-800"
            }`}
          >
            <Tag className="h-3 w-3" />
            {t.linkvault.allTags}
          </button>
          {allTagsWithCounts.map(([tag, count]) => (
            <button
              key={tag}
              type="button"
              onClick={() => setSelectedTag(selectedTag === tag ? "All" : tag)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                selectedTag === tag
                  ? "bg-sky-600 text-white shadow-sm"
                  : "bg-white text-zinc-600 ring-1 ring-zinc-200 hover:bg-zinc-50 dark:bg-zinc-900 dark:text-zinc-300 dark:ring-zinc-800"
              }`}
            >
              <span>#{tag}</span>
              <span
                className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                  selectedTag === tag
                    ? "bg-white/20 text-white"
                    : "bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400"
                }`}
              >
                {count}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Vault Items Grid */}
      <section className="mt-4 space-y-3">
        {hydrated && filteredItems.length === 0 ? (
          <div className="app-card flex flex-col items-center justify-center px-6 py-14 text-center">
            <Bookmark className="h-8 w-8 text-zinc-300 dark:text-zinc-700" />
            <p className="mt-3 text-sm font-semibold text-zinc-700 dark:text-zinc-300">
              {t.linkvault.emptyTitle}
            </p>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              {t.linkvault.emptyHint}
            </p>
          </div>
        ) : (
          filteredItems.map((item) => {
            const host = getHostname(item.url);
            return (
              <article
                key={item.id}
                className="app-card p-4 text-start transition hover:border-zinc-300 dark:hover:border-zinc-700 sm:p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <div
                      className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${
                        item.url
                          ? "bg-sky-500/15 text-sky-600 dark:text-sky-400"
                          : "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                      }`}
                    >
                      {item.url ? <Globe className="h-5 w-5" /> : <Lightbulb className="h-5 w-5" />}
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="text-base font-bold leading-snug text-zinc-950 dark:text-white">
                          {item.title}
                        </h3>
                        {item.pinned && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                            {t.linkvault.pinnedBadge}
                          </span>
                        )}
                      </div>

                      {host && (
                        <p
                          dir="ltr"
                          className="mt-0.5 truncate text-start font-mono text-xs text-sky-600 dark:text-sky-400"
                        >
                          {host}
                        </p>
                      )}

                      {item.notes && (
                        <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">
                          {item.notes}
                        </p>
                      )}

                      <div className="mt-3 flex flex-wrap items-center gap-1.5">
                        {item.tags.map((tg) => (
                          <button
                            key={tg}
                            type="button"
                            onClick={() => setSelectedTag(selectedTag === tg ? "All" : tg)}
                            className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-600 transition hover:bg-sky-500/15 hover:text-sky-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:text-sky-300"
                          >
                            #{tg}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Right Actions */}
                  <div className="flex shrink-0 flex-col items-end gap-2">
                    {item.url && (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-full bg-sky-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-sky-700 active:scale-95"
                      >
                        {t.linkvault.openLink}
                        <ExternalLink className="h-3.5 w-3.5 rtl:-scale-x-100" />
                      </a>
                    )}
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => togglePin(item.id)}
                        className={`rounded-lg p-1.5 transition ${
                          item.pinned
                            ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                            : "text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                        }`}
                        title={item.pinned ? t.linkvault.unpinTitle : t.linkvault.pinTitle}
                        aria-label={item.pinned ? t.linkvault.unpinTitle : t.linkvault.pinTitle}
                      >
                        <Pin className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => copyItem(item)}
                        className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                        title={item.url ? t.linkvault.copyUrl : t.linkvault.copyNote}
                        aria-label={t.common.copy}
                      >
                        {copiedId === item.id ? (
                          <Check className="h-3.5 w-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteItem(item.id)}
                        className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                        title={t.linkvault.deleteItem}
                        aria-label={t.linkvault.deleteItem}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </section>
    </AppShell>
  );
}
