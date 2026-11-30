"use client";

import React, { useMemo, useState } from "react";
import { Check, Flame, Plus, Trash2, Trophy, X } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useLanguage } from "@/components/LanguageProvider";
import { getAppById } from "@/lib/apps";
import { interpolate } from "@/lib/i18n";
import { addDaysToDateKey, formatLocalDateKey, useLocalStorage } from "@/lib/storage";

interface Habit {
  id: string;
  name: string;
  emoji: string;
  color: string;
  completions: string[]; // YYYY-MM-DD
  createdAt: string;
}

type AccentColorKey =
  | "Violet"
  | "Emerald"
  | "Sky"
  | "Rose"
  | "Amber"
  | "Indigo"
  | "Teal"
  | "Orange";

const ACCENT_COLORS: { name: AccentColorKey; hex: string }[] = [
  { name: "Violet", hex: "#8B5CF6" },
  { name: "Emerald", hex: "#10B981" },
  { name: "Sky", hex: "#0EA5E9" },
  { name: "Rose", hex: "#F43F5E" },
  { name: "Amber", hex: "#F59E0B" },
  { name: "Indigo", hex: "#6366F1" },
  { name: "Teal", hex: "#14B8A6" },
  { name: "Orange", hex: "#F97316" },
];

const QUICK_EMOJIS = ["🏃", "📚", "💧", "🧘", "💻", "✍️", "🥗", "🎸", "🌙", "🧠"];

function buildStarterHabits(): Habit[] {
  const today = formatLocalDateKey(new Date());
  const makePattern = (offsets: number[]) =>
    offsets.map((offset) => addDaysToDateKey(today, -offset));

  return [
    {
      id: "hg-1",
      name: "مشي صباحي وتمارين إطالة",
      emoji: "🏃",
      color: "#10B981",
      completions: makePattern([
        0, 1, 2, 3, 4, 6, 7, 8, 9, 11, 12, 14, 15, 16, 18, 19, 21, 22, 24, 25, 28, 30, 31, 34, 37,
        38, 41, 45, 48, 52, 56, 60, 64, 68, 72, 75,
      ]),
      createdAt: addDaysToDateKey(today, -80),
    },
    {
      id: "hg-2",
      name: "قراءة 20 صفحة يومياً",
      emoji: "📚",
      color: "#8B5CF6",
      completions: makePattern([
        1, 2, 3, 5, 6, 8, 10, 11, 13, 15, 17, 19, 20, 23, 25, 27, 29, 32, 35, 39, 42, 46, 50, 55,
        61, 66,
      ]),
      createdAt: addDaysToDateKey(today, -70),
    },
    {
      id: "hg-3",
      name: "شرب 2.5 لتر ماء",
      emoji: "💧",
      color: "#0EA5E9",
      completions: makePattern([
        0, 1, 2, 4, 5, 7, 8, 9, 10, 12, 13, 14, 16, 17, 18, 20, 21, 22, 26, 27, 28, 33, 34, 40, 44,
        49, 53, 58, 63, 70, 74, 82,
      ]),
      createdAt: addDaysToDateKey(today, -85),
    },
  ];
}

function computeHabitStreaks(completions: string[], todayKey: string): {
  current: number;
  best: number;
} {
  const set = new Set(completions);
  if (set.size === 0) return { current: 0, best: 0 };

  const yesterday = addDaysToDateKey(todayKey, -1);
  let current = 0;
  let cursor = set.has(todayKey) ? todayKey : set.has(yesterday) ? yesterday : "";
  while (cursor && set.has(cursor)) {
    current += 1;
    cursor = addDaysToDateKey(cursor, -1);
  }

  const sorted = Array.from(set).sort();
  let best = 0;
  let run = 0;
  let prev = "";
  for (const d of sorted) {
    if (prev && addDaysToDateKey(prev, 1) === d) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > best) best = run;
    prev = d;
  }

  return { current, best };
}

interface GridCell {
  dateKey: string;
  isFuture: boolean;
  label: string;
  monthShort: string;
  dayOfMonth: number;
}

function buildHeatmapWeeks(todayKey: string, localeTag: string, weekCount = 16): GridCell[][] {
  const [y, m, d] = todayKey.split("-").map(Number);
  const todayDate = new Date(y, m - 1, d);
  const daysUntilSaturday = 6 - todayDate.getDay();
  const gridEnd = new Date(todayDate);
  gridEnd.setDate(gridEnd.getDate() + daysUntilSaturday);

  const totalDays = weekCount * 7;
  const gridStart = new Date(gridEnd);
  gridStart.setDate(gridStart.getDate() - (totalDays - 1));

  const weeks: GridCell[][] = [];
  const monthFormatter = new Intl.DateTimeFormat(localeTag, { month: "short" });
  const labelFormatter = new Intl.DateTimeFormat(localeTag, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

  for (let w = 0; w < weekCount; w++) {
    const col: GridCell[] = [];
    for (let dow = 0; dow < 7; dow++) {
      const cellDate = new Date(gridStart);
      cellDate.setDate(gridStart.getDate() + w * 7 + dow);
      const dateKey = formatLocalDateKey(cellDate);
      col.push({
        dateKey,
        isFuture: dateKey > todayKey,
        label: labelFormatter.format(cellDate),
        monthShort: monthFormatter.format(cellDate),
        dayOfMonth: cellDate.getDate(),
      });
    }
    weeks.push(col);
  }

  return weeks;
}

export function HabitGridApp() {
  const app = getAppById("habitgrid");
  const { t } = useLanguage();
  const starterHabits = useMemo(() => buildStarterHabits(), []);
  const [habits, setHabits, hydrated] = useLocalStorage<Habit[]>(
    "dailyos_habitgrid_habits",
    starterHabits
  );

  const todayKey = useMemo(() => formatLocalDateKey(new Date()), []);
  const weeks = useMemo(
    () => buildHeatmapWeeks(todayKey, t.localeTag, 16),
    [todayKey, t.localeTag]
  );

  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState("✨");
  const [color, setColor] = useState(ACCENT_COLORS[0].hex);

  const completedTodayCount = useMemo(
    () => habits.filter((h) => h.completions.includes(todayKey)).length,
    [habits, todayKey]
  );

  const overallBestStreak = useMemo(() => {
    if (habits.length === 0) return 0;
    return Math.max(...habits.map((h) => computeHabitStreaks(h.completions, todayKey).best));
  }, [habits, todayKey]);

  const toggleDateForHabit = (habitId: string, dateKey: string) => {
    if (dateKey > todayKey) return;
    setHabits((prev) =>
      prev.map((h) => {
        if (h.id !== habitId) return h;
        const exists = h.completions.includes(dateKey);
        return {
          ...h,
          completions: exists
            ? h.completions.filter((d) => d !== dateKey)
            : [...h.completions, dateKey],
        };
      })
    );
  };

  const handleAddHabit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    const newHabit: Habit = {
      id: `hg-${Date.now()}`,
      name: trimmed,
      emoji: emoji || "✨",
      color,
      completions: [],
      createdAt: todayKey,
    };
    setHabits((prev) => [newHabit, ...prev]);
    setName("");
    setEmoji("✨");
    setColor(ACCENT_COLORS[0].hex);
    setShowAddForm(false);
  };

  const updateHabitColor = (habitId: string, nextColor: string) => {
    setHabits((prev) =>
      prev.map((h) => (h.id === habitId ? { ...h, color: nextColor } : h))
    );
  };

  const deleteHabit = (habitId: string) => {
    setHabits((prev) => prev.filter((h) => h.id !== habitId));
  };

  const todayProgressPct =
    habits.length > 0 ? Math.round((completedTodayCount / habits.length) * 100) : 0;

  return (
    <AppShell
      app={app}
      headerRight={
        <button
          type="button"
          onClick={() => setShowAddForm((prev) => !prev)}
          className="inline-flex h-9 items-center gap-1 rounded-full bg-violet-600 px-3.5 text-xs font-bold text-white shadow-sm transition hover:bg-violet-700"
        >
          {showAddForm ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
          <span>{showAddForm ? t.common.close : t.habitgrid.newHabit}</span>
        </button>
      }
    >
      {/* Today's Overall Progress Header Card */}
      <section className="app-card p-5 text-start">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              {t.habitgrid.todayProgressLabel}
            </p>
            <h2 className="mt-0.5 text-2xl font-extrabold tracking-tight text-zinc-950 dark:text-white">
              {interpolate(t.habitgrid.habitsDone, {
                done: hydrated ? completedTodayCount : 0,
                total: hydrated ? habits.length : 0,
              })}
            </h2>
          </div>
          <div className="flex items-center gap-2 text-xs font-semibold">
            <span className="inline-flex items-center gap-1 rounded-full bg-violet-500/10 px-3 py-1.5 text-violet-700 dark:text-violet-300">
              <Trophy className="h-3.5 w-3.5" />
              {interpolate(t.habitgrid.bestStreakPill, {
                days: hydrated ? overallBestStreak : 0,
              })}
            </span>
          </div>
        </div>
        <div className="mt-3.5 h-2.5 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500 transition-all duration-500"
            style={{ width: `${hydrated ? todayProgressPct : 0}%` }}
          />
        </div>
      </section>

      {/* Add Habit Drawer */}
      {showAddForm && (
        <section className="app-card mt-4 p-5 text-start">
          <h3 className="text-base font-bold text-zinc-950 dark:text-white">
            {t.habitgrid.createTitle}
          </h3>
          <form onSubmit={handleAddHabit} className="mt-4 space-y-4">
            <div>
              <label
                htmlFor="hg-name"
                className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400"
              >
                {t.habitgrid.habitNameLabel}
              </label>
              <input
                id="hg-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t.habitgrid.habitNamePlaceholder}
                className="mt-1 w-full rounded-2xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-violet-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-violet-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <span className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  {t.habitgrid.iconLabel}
                </span>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {QUICK_EMOJIS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => setEmoji(em)}
                      className={`flex h-9 w-9 items-center justify-center rounded-xl text-base transition ${
                        emoji === em
                          ? "bg-violet-600/15 ring-2 ring-violet-500"
                          : "bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700"
                      }`}
                    >
                      {em}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  {t.habitgrid.accentColorLabel}
                </span>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {ACCENT_COLORS.map((swatch) => {
                    const colorLabel = t.habitgrid.colorNames[swatch.name];
                    return (
                      <button
                        key={swatch.hex}
                        type="button"
                        onClick={() => setColor(swatch.hex)}
                        aria-label={colorLabel}
                        title={colorLabel}
                        className={`flex h-8 w-8 items-center justify-center rounded-full transition ${
                          color === swatch.hex
                            ? "scale-110 ring-2 ring-zinc-900 ring-offset-2 dark:ring-white dark:ring-offset-zinc-900"
                            : "opacity-80 hover:opacity-100"
                        }`}
                        style={{ backgroundColor: swatch.hex }}
                      >
                        {color === swatch.hex && <Check className="h-4 w-4 text-white" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="rounded-xl px-4 py-2 text-xs font-semibold text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                className="rounded-xl bg-violet-600 px-5 py-2 text-xs font-bold text-white transition hover:bg-violet-700"
              >
                {t.habitgrid.addHabit}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Habit Contribution Heatmap Cards */}
      <section className="mt-5 space-y-4">
        {hydrated && habits.length === 0 ? (
          <div className="app-card px-6 py-14 text-center">
            <p className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">
              {t.habitgrid.emptyTitle}
            </p>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              {t.habitgrid.emptyHint}
            </p>
          </div>
        ) : (
          habits.map((habit) => {
            const doneToday = habit.completions.includes(todayKey);
            const completionSet = new Set(habit.completions);
            const streaks = computeHabitStreaks(habit.completions, todayKey);

            return (
              <article key={habit.id} className="app-card p-5 text-start">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-xl"
                      style={{ backgroundColor: `${habit.color}20` }}
                    >
                      {habit.emoji}
                    </div>
                    <div className="min-w-0">
                      <h3 className="truncate text-base font-bold text-zinc-950 dark:text-white">
                        {habit.name}
                      </h3>
                      <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-zinc-500 dark:text-zinc-400">
                        <span className="inline-flex items-center gap-1 font-semibold text-zinc-700 dark:text-zinc-200">
                          <Flame className="h-3.5 w-3.5" style={{ color: habit.color }} />
                          {interpolate(t.habitgrid.currentStreak, { days: streaks.current })}
                        </span>
                        <span>{interpolate(t.habitgrid.bestLabel, { days: streaks.best })}</span>
                        <span>
                          {interpolate(t.habitgrid.totalLabel, {
                            count: habit.completions.length,
                          })}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* One-tap Daily Check-in Button */}
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => toggleDateForHabit(habit.id, todayKey)}
                      className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition active:scale-95"
                      style={
                        doneToday
                          ? { backgroundColor: habit.color, color: "#FFFFFF" }
                          : {
                              backgroundColor: `${habit.color}18`,
                              color: habit.color,
                            }
                      }
                    >
                      <Check className="h-3.5 w-3.5" />
                      {doneToday ? t.habitgrid.doneToday : t.habitgrid.checkIn}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteHabit(habit.id)}
                      className="rounded-full p-2 text-zinc-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                      aria-label={`${t.common.delete} ${habit.name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* GitHub-Style Contribution Heatmap Grid */}
                <div className="mt-5 overflow-x-auto pb-1 no-scrollbar">
                  <div className="inline-flex flex-col gap-1.5">
                    {/* Month labels row */}
                    <div className="flex items-center gap-1.5 ps-8 text-[10px] font-medium text-zinc-400">
                      {weeks.map((week, wIdx) => {
                        const firstOfMonth = week.find((c) => c.dayOfMonth <= 7);
                        const prevWeekFirst =
                          wIdx > 0 ? weeks[wIdx - 1].find((c) => c.dayOfMonth <= 7) : null;
                        const showLabel =
                          wIdx === 0 ||
                          (firstOfMonth &&
                            (!prevWeekFirst ||
                              prevWeekFirst.monthShort !== firstOfMonth.monthShort));
                        return (
                          <div key={wIdx} className="w-[15px] shrink-0 text-start">
                            {showLabel ? (firstOfMonth || week[0]).monthShort : ""}
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex gap-1.5">
                      {/* Day-of-week gutter */}
                      <div className="flex w-7 shrink-0 flex-col justify-between py-0.5 text-[9px] font-medium text-zinc-400">
                        <span className="h-[15px] leading-[15px]">&nbsp;</span>
                        <span className="h-[15px] leading-[15px]">{t.habitgrid.weekdays[0]}</span>
                        <span className="h-[15px] leading-[15px]">&nbsp;</span>
                        <span className="h-[15px] leading-[15px]">{t.habitgrid.weekdays[1]}</span>
                        <span className="h-[15px] leading-[15px]">&nbsp;</span>
                        <span className="h-[15px] leading-[15px]">{t.habitgrid.weekdays[2]}</span>
                        <span className="h-[15px] leading-[15px]">&nbsp;</span>
                      </div>

                      {/* 16 columns x 7 rows */}
                      {weeks.map((week, wIdx) => (
                        <div key={wIdx} className="flex flex-col gap-1.5">
                          {week.map((cell) => {
                            const filled = completionSet.has(cell.dateKey);
                            const isToday = cell.dateKey === todayKey;
                            const statusText = filled
                              ? t.habitgrid.completed
                              : t.habitgrid.missed;
                            return (
                              <button
                                key={cell.dateKey}
                                type="button"
                                disabled={cell.isFuture}
                                onClick={() => toggleDateForHabit(habit.id, cell.dateKey)}
                                title={`${cell.label} — ${statusText}`}
                                aria-label={`${habit.name} — ${cell.label}: ${statusText}`}
                                className={`h-[15px] w-[15px] rounded-[4px] transition ${
                                  cell.isFuture
                                    ? "cursor-default bg-transparent"
                                    : filled
                                      ? "hover:brightness-110"
                                      : "bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700"
                                } ${
                                  isToday
                                    ? "ring-2 ring-zinc-900 ring-offset-1 dark:ring-white dark:ring-offset-zinc-900"
                                    : ""
                                }`}
                                style={filled ? { backgroundColor: habit.color } : undefined}
                              />
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Color accent switcher footer */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-3 dark:border-zinc-800/80">
                  <span className="text-[11px] text-zinc-400">{t.habitgrid.tipText}</span>
                  <div className="flex items-center gap-1.5">
                    {ACCENT_COLORS.map((sw) => {
                      const label = t.habitgrid.colorNames[sw.name];
                      return (
                        <button
                          key={sw.hex}
                          type="button"
                          onClick={() => updateHabitColor(habit.id, sw.hex)}
                          title={label}
                          aria-label={`${habit.name} — ${label}`}
                          className={`h-4 w-4 rounded-full transition ${
                            habit.color === sw.hex
                              ? "scale-125 ring-2 ring-zinc-900 ring-offset-1 dark:ring-white dark:ring-offset-zinc-900"
                              : "opacity-60 hover:opacity-100"
                          }`}
                          style={{ backgroundColor: sw.hex }}
                        />
                      );
                    })}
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
