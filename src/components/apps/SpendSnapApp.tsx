"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Camera,
  Car,
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
  Package,
  Plus,
  Receipt,
  Search,
  Sparkles,
  Trash2,
  Utensils,
  Zap,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { OpenAISettingsModal } from "@/components/OpenAISettingsModal";
import { useLanguage } from "@/components/LanguageProvider";
import { getAppById } from "@/lib/apps";
import { interpolate, type Locale } from "@/lib/i18n";
import {
  getOpenAIKey,
  inferExpenseCategory,
  parseReceiptLocally,
  parseReceiptWithOpenAI,
  type ExpenseCategory,
} from "@/lib/openai";
import { formatLocalDateKey, useLocalStorage } from "@/lib/storage";

type CurrencyCode = "SDG" | "USD" | "EUR";

interface Expense {
  id: string;
  merchant: string;
  amount: number;
  category: ExpenseCategory;
  date: string; // YYYY-MM-DD
  note?: string;
  receiptScanned?: boolean;
}

const CURRENCIES: CurrencyCode[] = ["SDG", "USD", "EUR"];
const CATEGORIES: ExpenseCategory[] = ["Food", "Transport", "Bills", "Other"];

const CATEGORY_META: Record<
  ExpenseCategory,
  { color: string; bg: string; text: string; icon: React.ComponentType<{ className?: string }> }
> = {
  Food: {
    color: "#10B981",
    bg: "bg-emerald-500/15",
    text: "text-emerald-700 dark:text-emerald-300",
    icon: Utensils,
  },
  Transport: {
    color: "#0EA5E9",
    bg: "bg-sky-500/15",
    text: "text-sky-700 dark:text-sky-300",
    icon: Car,
  },
  Bills: {
    color: "#F59E0B",
    bg: "bg-amber-500/15",
    text: "text-amber-700 dark:text-amber-300",
    icon: Zap,
  },
  Other: {
    color: "#8B5CF6",
    bg: "bg-violet-500/15",
    text: "text-violet-700 dark:text-violet-300",
    icon: Package,
  },
};

function getCurrencySymbol(currency: CurrencyCode, lang: Locale): string {
  if (currency === "SDG") return lang === "ar" ? "ج.س" : "SDG";
  if (currency === "EUR") return "€";
  return "$";
}

function formatMoney(
  amount: number,
  currency: CurrencyCode,
  lang: Locale,
  compact = false
): string {
  const num = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: compact ? 0 : 2,
    maximumFractionDigits: compact ? 0 : 2,
  }).format(amount);

  if (currency === "SDG") {
    const sym = getCurrencySymbol("SDG", lang);
    return lang === "ar" ? `${num} ${sym}` : `${sym} ${num}`;
  }
  if (currency === "EUR") {
    return lang === "ar" ? `${num} €` : `€${num}`;
  }
  return lang === "ar" ? `${num} $` : `$${num}`;
}

function buildStarterExpenses(): Expense[] {
  const now = new Date();
  const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const day = (d: number) =>
    `${ym}-${String(Math.min(d, Math.max(1, now.getDate()))).padStart(2, "0")}`;
  return [
    {
      id: "ss-1",
      merchant: "Blue Bottle Coffee",
      amount: 6.75,
      category: "Food",
      date: day(now.getDate()),
      note: "Iced oat latte & croissant",
    },
    {
      id: "ss-2",
      merchant: "مواصلات العمل",
      amount: 32.0,
      category: "Transport",
      date: day(Math.max(1, now.getDate() - 1)),
      note: "ترحيل أسبوعي",
    },
    {
      id: "ss-3",
      merchant: "فاتورة إنترنت الألياف",
      amount: 65.0,
      category: "Bills",
      date: day(Math.max(1, now.getDate() - 3)),
      note: "اشتراك شهري",
    },
    {
      id: "ss-4",
      merchant: "سوبرماركت البقالة",
      amount: 54.4,
      category: "Food",
      date: day(Math.max(1, now.getDate() - 4)),
      note: "مشتريات الأسبوع",
      receiptScanned: true,
    },
    {
      id: "ss-5",
      merchant: "قرطاسية ومفكرة",
      amount: 18.9,
      category: "Other",
      date: day(Math.max(1, now.getDate() - 6)),
      note: "دفتر ملاحظات وأقلام",
    },
  ];
}

export function SpendSnapApp() {
  const app = getAppById("spendsnap");
  const { lang, t } = useLanguage();
  const starterData = useMemo(() => buildStarterExpenses(), []);
  const [expenses, setExpenses, hydrated] = useLocalStorage<Expense[]>(
    "dailyos_spendsnap_expenses",
    starterData
  );
  const [currency, setCurrency] = useLocalStorage<CurrencyCode>(
    "dailyos_spendsnap_currency",
    "SDG"
  );

  const [hasOpenAIKey, setHasOpenAIKey] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const todayKey = useMemo(() => formatLocalDateKey(new Date()), []);
  const [monthCursor, setMonthCursor] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });

  // Form state
  const [merchant, setMerchant] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<ExpenseCategory>("Food");
  const [manualCatLocked, setManualCatLocked] = useState(false);
  const [date, setDate] = useState(todayKey);
  const [note, setNote] = useState("");

  // Receipt upload state
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scanStatus, setScanStatus] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Filter state
  const [filterCat, setFilterCat] = useState<"All" | ExpenseCategory>("All");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    setHasOpenAIKey(Boolean(getOpenAIKey()));
    const sync = () => setHasOpenAIKey(Boolean(getOpenAIKey()));
    window.addEventListener("dailyos-openai-key-changed", sync);
    return () => window.removeEventListener("dailyos-openai-key-changed", sync);
  }, []);

  const handleMerchantChange = (val: string) => {
    setMerchant(val);
    if (!manualCatLocked && val.trim().length >= 2) {
      setCategory(inferExpenseCategory(val));
    }
  };

  const handleReceiptSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsScanning(true);
    setScanStatus(null);

    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(new Error("Failed to read receipt image"));
      reader.readAsDataURL(file);
    }).catch(() => "");

    if (dataUrl) {
      setReceiptPreview(dataUrl);
    }

    const apiKey = getOpenAIKey();
    try {
      if (apiKey && dataUrl) {
        const parsed = await parseReceiptWithOpenAI(dataUrl, apiKey, todayKey, lang);
        setMerchant(parsed.merchant);
        setAmount(parsed.amount > 0 ? String(parsed.amount) : "");
        setCategory(parsed.category);
        setManualCatLocked(true);
        setDate(parsed.date);
        setNote(parsed.note);
        setScanStatus(t.spendsnap.scannedVisionMsg);
      } else {
        const parsed = parseReceiptLocally(file.name, todayKey, lang);
        setMerchant(parsed.merchant);
        setAmount(String(parsed.amount));
        setCategory(parsed.category);
        setManualCatLocked(true);
        setDate(parsed.date);
        setNote(parsed.note);
        setScanStatus(t.spendsnap.scannedLocalMsg);
      }
    } catch (err) {
      const parsed = parseReceiptLocally(file.name, todayKey, lang);
      setMerchant(parsed.merchant);
      setAmount(String(parsed.amount));
      setCategory(parsed.category);
      setDate(parsed.date);
      setScanStatus(
        `${err instanceof Error ? err.message : "Vision scan failed"} — ${t.spendsnap.visionFailedSuffix}`
      );
    } finally {
      setIsScanning(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = parseFloat(amount);
    if (!merchant.trim() || Number.isNaN(numeric) || numeric <= 0) return;

    const newExpense: Expense = {
      id: `ss-${Date.now()}`,
      merchant: merchant.trim(),
      amount: Number(numeric.toFixed(2)),
      category,
      date: date || todayKey,
      note: note.trim() || undefined,
      receiptScanned: Boolean(receiptPreview),
    };

    setExpenses((prev) => [newExpense, ...prev]);

    const [y, m] = newExpense.date.split("-").map(Number);
    if (y && m) {
      setMonthCursor({ year: y, month: m - 1 });
    }

    setMerchant("");
    setAmount("");
    setNote("");
    setManualCatLocked(false);
    setReceiptPreview(null);
    setScanStatus(null);
  };

  const deleteExpense = (id: string) => {
    setExpenses((prev) => prev.filter((e) => e.id !== id));
  };

  const selectedMonthPrefix = `${monthCursor.year}-${String(monthCursor.month + 1).padStart(2, "0")}`;
  const selectedMonthLabel = new Intl.DateTimeFormat(t.localeTag, {
    month: "long",
    year: "numeric",
  }).format(new Date(monthCursor.year, monthCursor.month, 1));

  const monthlyExpenses = useMemo(
    () =>
      expenses
        .filter((e) => e.date.startsWith(selectedMonthPrefix))
        .sort((a, b) => b.date.localeCompare(a.date)),
    [expenses, selectedMonthPrefix]
  );

  const monthlyTotal = useMemo(
    () => monthlyExpenses.reduce((sum, e) => sum + e.amount, 0),
    [monthlyExpenses]
  );

  const categoryTotals = useMemo(() => {
    const totals: Record<ExpenseCategory, number> = {
      Food: 0,
      Transport: 0,
      Bills: 0,
      Other: 0,
    };
    for (const exp of monthlyExpenses) {
      totals[exp.category] = (totals[exp.category] || 0) + exp.amount;
    }
    return totals;
  }, [monthlyExpenses]);

  const weeklyBuckets = useMemo(() => {
    const buckets = [
      { label: t.spendsnap.weeks[0], total: 0 },
      { label: t.spendsnap.weeks[1], total: 0 },
      { label: t.spendsnap.weeks[2], total: 0 },
      { label: t.spendsnap.weeks[3], total: 0 },
    ];
    for (const exp of monthlyExpenses) {
      const dayNum = Number(exp.date.split("-")[2] || "1");
      const idx = dayNum <= 7 ? 0 : dayNum <= 14 ? 1 : dayNum <= 21 ? 2 : 3;
      buckets[idx].total += exp.amount;
    }
    const maxVal = Math.max(1, ...buckets.map((b) => b.total));
    return buckets.map((b) => ({ ...b, pct: Math.round((b.total / maxVal) * 100) }));
  }, [monthlyExpenses, t.spendsnap.weeks]);

  const filteredList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return monthlyExpenses.filter((exp) => {
      if (filterCat !== "All" && exp.category !== filterCat) return false;
      if (!q) return true;
      return (
        exp.merchant.toLowerCase().includes(q) ||
        exp.category.toLowerCase().includes(q) ||
        t.spendsnap.categories[exp.category].toLowerCase().includes(q) ||
        (exp.note || "").toLowerCase().includes(q)
      );
    });
  }, [monthlyExpenses, filterCat, searchQuery, t.spendsnap.categories]);

  const donutSegments = useMemo(() => {
    const radius = 52;
    const circumference = 2 * Math.PI * radius;
    let offset = 0;
    return CATEGORIES.map((cat) => {
      const val = categoryTotals[cat];
      const fraction = monthlyTotal > 0 ? val / monthlyTotal : 0;
      const dash = fraction * circumference;
      const seg = {
        category: cat,
        value: val,
        pct: Math.round(fraction * 100),
        color: CATEGORY_META[cat].color,
        dashArray: `${dash} ${circumference - dash}`,
        dashOffset: -offset,
      };
      offset += dash;
      return seg;
    });
  }, [categoryTotals, monthlyTotal]);

  const shiftMonth = (delta: number) => {
    const dt = new Date(monthCursor.year, monthCursor.month + delta, 1);
    setMonthCursor({ year: dt.getFullYear(), month: dt.getMonth() });
  };

  const exportCsv = () => {
    const header = `Date,Merchant,Category,Amount (${currency}),Note`;
    const rows = monthlyExpenses.map(
      (e) =>
        `${e.date},"${e.merchant.replace(/"/g, '""')}",${e.category},${e.amount.toFixed(2)},"${(e.note || "").replace(/"/g, '""')}"`
    );
    const blob = new Blob([[header, ...rows].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `spendsnap-${selectedMonthPrefix}-${currency.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const currencySymbol = getCurrencySymbol(currency, lang);

  return (
    <AppShell
      app={app}
      onOpenSettings={() => setSettingsOpen(true)}
      hasOpenAIKey={hasOpenAIKey}
      headerRight={
        <div
          className="inline-flex items-center rounded-full bg-zinc-100 p-0.5 dark:bg-zinc-800/90"
          role="group"
          aria-label={t.spendsnap.currencyLabel}
        >
          {CURRENCIES.map((cur) => {
            const active = currency === cur;
            return (
              <button
                key={cur}
                type="button"
                onClick={() => setCurrency(cur)}
                className={`rounded-full px-2 py-1 text-[11px] font-bold transition ${
                  active
                    ? "bg-emerald-600 text-white shadow-sm"
                    : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white"
                }`}
              >
                {cur === "SDG" && lang === "ar" ? "ج.س" : cur}
              </button>
            );
          })}
        </div>
      }
    >
      {/* Quick Expense Entry + Receipt Scan */}
      <section className="app-card p-5 text-start sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-zinc-950 dark:text-white">
              {t.spendsnap.logExpense}
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {t.spendsnap.logSubtitle}
            </p>
          </div>
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleReceiptSelected}
              className="hidden"
            />
            <button
              type="button"
              disabled={isScanning}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600/10 px-3.5 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-600/20 disabled:opacity-60 dark:bg-emerald-400/15 dark:text-emerald-300"
            >
              {isScanning ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Camera className="h-3.5 w-3.5" />
              )}
              <span>{hasOpenAIKey ? t.spendsnap.scanVision : t.spendsnap.uploadReceipt}</span>
            </button>
          </div>
        </div>

        {(receiptPreview || scanStatus) && (
          <div className="mt-4 flex items-center gap-3 rounded-2xl border border-emerald-200/80 bg-emerald-50/70 p-3 dark:border-emerald-900/50 dark:bg-emerald-950/30">
            {receiptPreview && (
              <img
                src={receiptPreview}
                alt="Uploaded receipt preview"
                className="h-14 w-14 shrink-0 rounded-xl object-cover ring-1 ring-black/10"
              />
            )}
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
                {isScanning ? t.spendsnap.analyzingReceipt : t.spendsnap.receiptReady}
              </p>
              {scanStatus && (
                <p className="mt-0.5 text-[11px] text-emerald-700/80 dark:text-emerald-300/80">
                  {scanStatus}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setReceiptPreview(null);
                setScanStatus(null);
              }}
              className="rounded-lg px-2 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-500/10 dark:text-emerald-300"
            >
              {t.common.clear}
            </button>
          </div>
        )}

        <form onSubmit={handleAddExpense} className="mt-4 space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <div className="sm:col-span-5">
              <label
                htmlFor="ss-merchant"
                className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400"
              >
                {t.spendsnap.merchantLabel}
              </label>
              <input
                id="ss-merchant"
                type="text"
                required
                value={merchant}
                onChange={(e) => handleMerchantChange(e.target.value)}
                placeholder={t.spendsnap.merchantPlaceholder}
                className="mt-1 w-full rounded-2xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>

            <div className="sm:col-span-3">
              <label
                htmlFor="ss-amount"
                className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400"
              >
                {interpolate(t.spendsnap.amountLabel, { symbol: currencySymbol })}
              </label>
              <input
                id="ss-amount"
                type="number"
                dir="ltr"
                step="0.01"
                min="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="12.50"
                className="mt-1 w-full rounded-2xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm font-semibold tabular-nums text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>

            <div className="sm:col-span-4">
              <label
                htmlFor="ss-date"
                className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400"
              >
                {t.spendsnap.dateLabel}
              </label>
              <input
                id="ss-date"
                type="date"
                dir="ltr"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-1 w-full rounded-2xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-900 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>
          </div>

          {/* Automatic Category Selector Chips */}
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                {t.spendsnap.categoryLabel}{" "}
                {!manualCatLocked && merchant.trim().length >= 2 && `· ${t.spendsnap.autoDetected}`}
              </span>
            </div>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {CATEGORIES.map((cat) => {
                const active = category === cat;
                const Icon = CATEGORY_META[cat].icon;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setCategory(cat);
                      setManualCatLocked(true);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                      active
                        ? "bg-zinc-950 text-white dark:bg-white dark:text-zinc-950"
                        : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {t.spendsnap.categories[cat]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row">
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t.spendsnap.notePlaceholder}
              className="flex-1 rounded-2xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            />
            <button
              type="submit"
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 active:scale-[0.99]"
            >
              <Plus className="h-4 w-4" />
              {t.spendsnap.addExpense}
            </button>
          </div>
        </form>
      </section>

      {/* Monthly Spending Summary Chart */}
      <section className="app-card mt-5 p-5 text-start sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              {t.spendsnap.monthlySummary}
            </p>
            <h2 className="mt-0.5 text-2xl font-extrabold tabular-nums tracking-tight text-zinc-950 dark:text-white">
              {hydrated
                ? formatMoney(monthlyTotal, currency, lang)
                : formatMoney(0, currency, lang)}
            </h2>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              className="rounded-full bg-zinc-100 p-2 text-zinc-600 transition hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
              aria-label={t.spendsnap.prevMonth}
            >
              <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
            </button>
            <span className="min-w-[130px] text-center text-xs font-bold text-zinc-800 dark:text-zinc-100">
              {selectedMonthLabel}
            </span>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              className="rounded-full bg-zinc-100 p-2 text-zinc-600 transition hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
              aria-label={t.spendsnap.nextMonth}
            >
              <ChevronRight className="h-4 w-4 rtl:rotate-180" />
            </button>
          </div>
        </div>

        {/* Donut Chart + Category Breakdown + Weekly Bars */}
        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="flex items-center gap-5">
            <div className="relative h-32 w-32 shrink-0">
              <svg viewBox="0 0 132 132" className="h-full w-full -rotate-90">
                <circle
                  cx="66"
                  cy="66"
                  r="52"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="16"
                  className="text-zinc-100 dark:text-zinc-800"
                />
                {monthlyTotal > 0 &&
                  donutSegments.map((seg) => (
                    <circle
                      key={seg.category}
                      cx="66"
                      cy="66"
                      r="52"
                      fill="none"
                      stroke={seg.color}
                      strokeWidth="16"
                      strokeDasharray={seg.dashArray}
                      strokeDashoffset={seg.dashOffset}
                      className="transition-all duration-500"
                    />
                  ))}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-[10px] font-semibold text-zinc-400">{t.spendsnap.items}</span>
                <span className="text-base font-extrabold tabular-nums text-zinc-900 dark:text-white">
                  {hydrated ? monthlyExpenses.length : 0}
                </span>
              </div>
            </div>

            <div className="flex-1 space-y-2.5">
              {donutSegments.map((seg) => (
                <div key={seg.category} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 font-semibold text-zinc-700 dark:text-zinc-200">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: seg.color }}
                      />
                      {t.spendsnap.categories[seg.category]}
                    </span>
                    <span className="font-bold tabular-nums text-zinc-900 dark:text-white">
                      {formatMoney(seg.value, currency, lang)}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${seg.pct}%`,
                        backgroundColor: seg.color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Weekly Spend Bar Chart */}
          <div className="flex flex-col justify-between rounded-2xl bg-zinc-50 p-4 dark:bg-zinc-950/60">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-zinc-700 dark:text-zinc-200">
                {t.spendsnap.weeklyBreakdown}
              </span>
              <span className="text-[11px] text-zinc-400">
                {interpolate(t.spendsnap.avgPerTx, {
                  amount: formatMoney(
                    monthlyExpenses.length > 0 ? monthlyTotal / monthlyExpenses.length : 0,
                    currency,
                    lang
                  ),
                })}
              </span>
            </div>
            <div className="mt-4 flex h-28 items-end justify-between gap-3 px-1">
              {weeklyBuckets.map((wk) => (
                <div key={wk.label} className="flex flex-1 flex-col items-center gap-1.5">
                  <span className="truncate text-[10px] font-bold tabular-nums text-zinc-500 dark:text-zinc-400">
                    {formatMoney(Math.round(wk.total), currency, lang, true)}
                  </span>
                  <div className="flex h-16 w-full items-end rounded-xl bg-zinc-200/70 p-1 dark:bg-zinc-800/80">
                    <div
                      className="w-full rounded-lg bg-gradient-to-t from-emerald-600 to-teal-400 transition-all duration-500"
                      style={{
                        height: wk.total > 0 ? `${Math.max(14, wk.pct)}%` : "0%",
                      }}
                    />
                  </div>
                  <span className="text-[10px] font-semibold text-zinc-500 dark:text-zinc-400">
                    {wk.label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Transactions History */}
      <section className="mt-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {(["All", ...CATEGORIES] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFilterCat(cat)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  filterCat === cat
                    ? "bg-zinc-950 text-white dark:bg-white dark:text-zinc-950"
                    : "bg-white text-zinc-600 ring-1 ring-zinc-200 hover:bg-zinc-50 dark:bg-zinc-900 dark:text-zinc-300 dark:ring-zinc-800"
                }`}
              >
                {t.spendsnap.categories[cat]}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.common.search}
                className="w-36 rounded-full border border-zinc-200 bg-white py-1.5 pe-3 ps-8 text-xs text-zinc-900 focus:border-emerald-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 sm:w-44"
              />
            </div>
            {monthlyExpenses.length > 0 && (
              <button
                type="button"
                onClick={exportCsv}
                className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-zinc-600 ring-1 ring-zinc-200 transition hover:bg-zinc-50 dark:bg-zinc-900 dark:text-zinc-300 dark:ring-zinc-800"
                title={t.spendsnap.exportCsvTitle}
              >
                <Download className="h-3.5 w-3.5" />
                {t.spendsnap.csv}
              </button>
            )}
          </div>
        </div>

        {hydrated && filteredList.length === 0 ? (
          <div className="app-card flex flex-col items-center justify-center px-6 py-12 text-center">
            <Receipt className="h-8 w-8 text-zinc-300 dark:text-zinc-700" />
            <p className="mt-3 text-sm font-semibold text-zinc-700 dark:text-zinc-300">
              {interpolate(t.spendsnap.emptyMonth, { month: selectedMonthLabel })}
            </p>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              {t.spendsnap.emptyHint}
            </p>
          </div>
        ) : (
          <div className="app-card divide-y divide-zinc-100 overflow-hidden dark:divide-zinc-800/80">
            {filteredList.map((exp) => {
              const meta = CATEGORY_META[exp.category];
              const Icon = meta.icon;
              return (
                <div
                  key={exp.id}
                  className="flex items-center justify-between gap-3 px-4 py-3.5 text-start transition hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${meta.bg} ${meta.text}`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                          {exp.merchant}
                        </p>
                        {exp.receiptScanned && (
                          <span className="rounded-md bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                            {t.spendsnap.receiptBadge}
                          </span>
                        )}
                      </div>
                      <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                        <span dir="ltr">{exp.date}</span> · {t.spendsnap.categories[exp.category]}
                        {exp.note ? ` · ${exp.note}` : ""}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <span className="text-sm font-bold tabular-nums text-zinc-950 dark:text-white">
                      {formatMoney(exp.amount, currency, lang)}
                    </span>
                    <button
                      type="button"
                      onClick={() => deleteExpense(exp.id)}
                      className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                      aria-label={`${t.common.delete} ${exp.merchant}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <OpenAISettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        appName={t.apps.spendsnap.name}
        featureDescription={t.spendsnap.aiSettingsDesc}
        onKeyUpdated={(hasKey) => setHasOpenAIKey(hasKey)}
      />
    </AppShell>
  );
}
