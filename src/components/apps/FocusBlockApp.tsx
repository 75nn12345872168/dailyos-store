"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Coffee,
  Flame,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Target,
  Trash2,
  Volume2,
  VolumeX,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useLanguage } from "@/components/LanguageProvider";
import { getAppById } from "@/lib/apps";
import { interpolate } from "@/lib/i18n";
import { addDaysToDateKey, formatLocalDateKey, useLocalStorage } from "@/lib/storage";

interface FocusSession {
  id: string;
  task: string;
  durationMin: number;
  dateKey: string; // YYYY-MM-DD
  completedAt: string;
}

interface PresetConfig {
  id: string;
  label: string;
  focusMin: number;
  breakMin: number;
}

const BUILTIN_PRESETS: PresetConfig[] = [
  { id: "classic", label: "25 / 5", focusMin: 25, breakMin: 5 },
  { id: "deep", label: "50 / 10", focusMin: 50, breakMin: 10 },
  { id: "sprint", label: "15 / 3", focusMin: 15, breakMin: 3 },
];

function buildStarterSessions(): FocusSession[] {
  const today = formatLocalDateKey(new Date());
  const yesterday = addDaysToDateKey(today, -1);
  const twoDaysAgo = addDaysToDateKey(today, -2);
  return [
    {
      id: "fb-starter-1",
      task: "مراجعة التصميم وتنظيم المهام",
      durationMin: 25,
      dateKey: today,
      completedAt: new Date(Date.now() - 1000 * 60 * 50).toISOString(),
    },
    {
      id: "fb-starter-2",
      task: "تخطيط الأسبوع والرد على البريد",
      durationMin: 25,
      dateKey: yesterday,
      completedAt: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
    },
    {
      id: "fb-starter-3",
      task: "جلسة قراءة عميقة",
      durationMin: 50,
      dateKey: twoDaysAgo,
      completedAt: new Date(Date.now() - 1000 * 60 * 60 * 48).toISOString(),
    },
  ];
}

function playCompletionChime() {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.14);
      gain.gain.setValueAtTime(0.001, ctx.currentTime + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + idx * 0.14 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + idx * 0.14 + 0.75);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.14);
      osc.stop(ctx.currentTime + idx * 0.14 + 0.8);
    });
  } catch {
    // Ignore audio context autoplay restrictions
  }
}

function computeStreak(sessions: FocusSession[]): { current: number; best: number } {
  const uniqueDates = new Set(sessions.map((s) => s.dateKey));
  if (uniqueDates.size === 0) return { current: 0, best: 0 };

  const today = formatLocalDateKey(new Date());
  const yesterday = addDaysToDateKey(today, -1);

  let current = 0;
  let cursor = uniqueDates.has(today) ? today : uniqueDates.has(yesterday) ? yesterday : "";
  while (cursor && uniqueDates.has(cursor)) {
    current += 1;
    cursor = addDaysToDateKey(cursor, -1);
  }

  const sorted = Array.from(uniqueDates).sort();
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

function formatClock(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function FocusBlockApp() {
  const app = getAppById("focusblock");
  const { t } = useLanguage();
  const starter = useMemo(() => buildStarterSessions(), []);
  const [sessions, setSessions, hydrated] = useLocalStorage<FocusSession[]>(
    "dailyos_focusblock_sessions",
    starter
  );
  const [customConfig, setCustomConfig] = useLocalStorage<{ focusMin: number; breakMin: number }>(
    "dailyos_focusblock_custom",
    { focusMin: 35, breakMin: 7 }
  );

  const [activePresetId, setActivePresetId] = useState<string>("classic");
  const [phase, setPhase] = useState<"focus" | "break">("focus");
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [taskLabel, setTaskLabel] = useState("");
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [showCustomEditor, setShowCustomEditor] = useState(false);
  const [customFocusInput, setCustomFocusInput] = useState(String(customConfig.focusMin));
  const [customBreakInput, setCustomBreakInput] = useState(String(customConfig.breakMin));
  const [completionBanner, setCompletionBanner] = useState<string | null>(null);

  const taskRef = useRef(taskLabel);
  taskRef.current = taskLabel;
  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;

  useEffect(() => {
    setCustomFocusInput(String(customConfig.focusMin));
    setCustomBreakInput(String(customConfig.breakMin));
  }, [customConfig]);

  const currentDurations = useMemo(() => {
    if (activePresetId === "custom") {
      return customConfig;
    }
    const found = BUILTIN_PRESETS.find((p) => p.id === activePresetId) || BUILTIN_PRESETS[0];
    return { focusMin: found.focusMin, breakMin: found.breakMin };
  }, [activePresetId, customConfig]);

  const totalPhaseSeconds =
    (phase === "focus" ? currentDurations.focusMin : currentDurations.breakMin) * 60;

  const completePhase = useCallback(
    (logFocusSession: boolean) => {
      setIsRunning(false);
      if (soundRef.current) {
        playCompletionChime();
      }

      if (phase === "focus" && logFocusSession) {
        const entry: FocusSession = {
          id: `fb-${Date.now()}`,
          task: taskRef.current.trim() || t.focusblock.defaultTaskName,
          durationMin: currentDurations.focusMin,
          dateKey: formatLocalDateKey(new Date()),
          completedAt: new Date().toISOString(),
        };
        setSessions((prev) => [entry, ...prev]);
        setCompletionBanner(
          interpolate(t.focusblock.completedFocusBanner, {
            focus: currentDurations.focusMin,
            break: currentDurations.breakMin,
          })
        );
        setPhase("break");
        setSecondsLeft(currentDurations.breakMin * 60);
      } else {
        setCompletionBanner(t.focusblock.completedBreakBanner);
        setPhase("focus");
        setSecondsLeft(currentDurations.focusMin * 60);
      }
    },
    [
      currentDurations.breakMin,
      currentDurations.focusMin,
      phase,
      setSessions,
      t.focusblock.completedBreakBanner,
      t.focusblock.completedFocusBanner,
      t.focusblock.defaultTaskName,
    ]
  );

  useEffect(() => {
    if (!isRunning) return;
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(id);
          setTimeout(() => completePhase(true), 0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [isRunning, completePhase]);

  useEffect(() => {
    if (isRunning) {
      document.title = `${formatClock(secondsLeft)} · ${
        phase === "focus" ? t.focusblock.focus : t.focusblock.breakLabel
      } | FocusBlock`;
    } else {
      document.title = "FocusBlock | DailyOS";
    }
    return () => {
      document.title = "FocusBlock | DailyOS";
    };
  }, [isRunning, secondsLeft, phase, t.focusblock.focus, t.focusblock.breakLabel]);

  const formatTimeOfDay = (iso: string): string => {
    try {
      return new Intl.DateTimeFormat(t.localeTag, {
        hour: "numeric",
        minute: "2-digit",
      }).format(new Date(iso));
    } catch {
      return "";
    }
  };

  const selectPreset = (presetId: string) => {
    setIsRunning(false);
    setCompletionBanner(null);
    setActivePresetId(presetId);
    setPhase("focus");
    if (presetId === "custom") {
      setShowCustomEditor(true);
      setSecondsLeft(customConfig.focusMin * 60);
    } else {
      setShowCustomEditor(false);
      const p = BUILTIN_PRESETS.find((x) => x.id === presetId) || BUILTIN_PRESETS[0];
      setSecondsLeft(p.focusMin * 60);
    }
  };

  const applyCustomPreset = (e: React.FormEvent) => {
    e.preventDefault();
    const f = Math.min(120, Math.max(1, parseInt(customFocusInput, 10) || 25));
    const b = Math.min(60, Math.max(1, parseInt(customBreakInput, 10) || 5));
    setCustomConfig({ focusMin: f, breakMin: b });
    setActivePresetId("custom");
    setIsRunning(false);
    setPhase("focus");
    setSecondsLeft(f * 60);
    setShowCustomEditor(false);
  };

  const switchPhase = (nextPhase: "focus" | "break") => {
    setIsRunning(false);
    setCompletionBanner(null);
    setPhase(nextPhase);
    setSecondsLeft(
      (nextPhase === "focus" ? currentDurations.focusMin : currentDurations.breakMin) * 60
    );
  };

  const resetTimer = () => {
    setIsRunning(false);
    setCompletionBanner(null);
    setSecondsLeft(totalPhaseSeconds);
  };

  const todayKey = useMemo(() => formatLocalDateKey(new Date()), []);
  const todaySessions = useMemo(
    () => sessions.filter((s) => s.dateKey === todayKey),
    [sessions, todayKey]
  );
  const todayMinutes = useMemo(
    () => todaySessions.reduce((sum, s) => sum + s.durationMin, 0),
    [todaySessions]
  );
  const streak = useMemo(() => computeStreak(sessions), [sessions]);

  const progress =
    totalPhaseSeconds > 0 ? Math.min(1, Math.max(0, 1 - secondsLeft / totalPhaseSeconds)) : 0;
  const ringRadius = 104;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const strokeDashoffset = ringCircumference * (1 - progress);

  return (
    <AppShell
      app={app}
      headerRight={
        <button
          type="button"
          onClick={() => {
            const next = !soundEnabled;
            setSoundEnabled(next);
            if (next) playCompletionChime();
          }}
          className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-zinc-100 text-zinc-700 transition hover:bg-zinc-200 dark:bg-zinc-800/90 dark:text-zinc-200 dark:hover:bg-zinc-700"
          aria-label={soundEnabled ? t.focusblock.muteLabel : t.focusblock.unmuteLabel}
          title={soundEnabled ? t.focusblock.muteLabel : t.focusblock.unmuteLabel}
        >
          {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
        </button>
      }
    >
      {/* KPI Strip */}
      <section className="grid grid-cols-3 gap-3">
        <div className="app-card p-4 text-center">
          <div className="mx-auto flex h-8 w-8 items-center justify-center rounded-xl bg-orange-500/15 text-orange-600 dark:text-orange-400">
            <Flame className="h-4 w-4" />
          </div>
          <p className="mt-2 text-2xl font-extrabold tabular-nums text-zinc-950 dark:text-white">
            {hydrated ? streak.current : 0}
          </p>
          <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
            {t.focusblock.dayStreak}{" "}
            {hydrated && streak.best > 0
              ? `(${interpolate(t.focusblock.bestStreak, { best: streak.best })})`
              : ""}
          </p>
        </div>

        <div className="app-card p-4 text-center">
          <div className="mx-auto flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
            <CheckCircle2 className="h-4 w-4" />
          </div>
          <p className="mt-2 text-2xl font-extrabold tabular-nums text-zinc-950 dark:text-white">
            {hydrated ? todaySessions.length : 0}
          </p>
          <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
            {t.focusblock.blocksToday}
          </p>
        </div>

        <div className="app-card p-4 text-center">
          <div className="mx-auto flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
            <Clock className="h-4 w-4" />
          </div>
          <p className="mt-2 text-2xl font-extrabold tabular-nums text-zinc-950 dark:text-white">
            {hydrated ? todayMinutes : 0}
            {t.focusblock.minShort}
          </p>
          <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
            {t.focusblock.focusedToday}
          </p>
        </div>
      </section>

      {/* Main Minimalist Pomodoro Card */}
      <section className="app-card mt-5 p-6">
        <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
          <div className="inline-flex rounded-full bg-zinc-100 p-1 dark:bg-zinc-800/90">
            <button
              type="button"
              onClick={() => switchPhase("focus")}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition ${
                phase === "focus"
                  ? "bg-white text-orange-600 shadow-sm dark:bg-zinc-950 dark:text-orange-400"
                  : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
              }`}
            >
              <Target className="h-3.5 w-3.5" />
              {t.focusblock.focus}
            </button>
            <button
              type="button"
              onClick={() => switchPhase("break")}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition ${
                phase === "break"
                  ? "bg-white text-emerald-600 shadow-sm dark:bg-zinc-950 dark:text-emerald-400"
                  : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
              }`}
            >
              <Coffee className="h-3.5 w-3.5" />
              {t.focusblock.breakLabel}
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {BUILTIN_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                dir="ltr"
                onClick={() => selectPreset(p.id)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  activePresetId === p.id
                    ? "bg-zinc-950 text-white dark:bg-white dark:text-zinc-950"
                    : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
                }`}
              >
                {p.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => selectPreset("custom")}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                activePresetId === "custom"
                  ? "bg-zinc-950 text-white dark:bg-white dark:text-zinc-950"
                  : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
              }`}
            >
              <SlidersHorizontal className="h-3 w-3" />
              {t.focusblock.custom}
            </button>
          </div>
        </div>

        {/* Custom Preset Editor */}
        {showCustomEditor && (
          <form
            onSubmit={applyCustomPreset}
            className="mt-4 flex flex-wrap items-end justify-center gap-3 rounded-2xl bg-zinc-50 p-3.5 dark:bg-zinc-950/60"
          >
            <div className="text-start">
              <label className="block text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                {t.focusblock.focusMinLabel}
              </label>
              <input
                type="number"
                dir="ltr"
                min={1}
                max={120}
                value={customFocusInput}
                onChange={(e) => setCustomFocusInput(e.target.value)}
                className="mt-1 w-24 rounded-xl border border-zinc-200 bg-white px-3 py-1.5 text-sm font-semibold text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              />
            </div>
            <div className="text-start">
              <label className="block text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                {t.focusblock.breakMinLabel}
              </label>
              <input
                type="number"
                dir="ltr"
                min={1}
                max={60}
                value={customBreakInput}
                onChange={(e) => setCustomBreakInput(e.target.value)}
                className="mt-1 w-24 rounded-xl border border-zinc-200 bg-white px-3 py-1.5 text-sm font-semibold text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl bg-orange-600 px-4 py-2 text-xs font-bold text-white hover:bg-orange-700"
            >
              {t.focusblock.applyPreset}
            </button>
          </form>
        )}

        {/* Task Label Input */}
        <div className="mx-auto mt-6 max-w-md">
          <input
            type="text"
            value={taskLabel}
            onChange={(e) => setTaskLabel(e.target.value)}
            placeholder={t.focusblock.taskPlaceholder}
            aria-label={t.focusblock.taskAria}
            className="w-full rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-2.5 text-center text-sm font-medium text-zinc-900 placeholder:text-zinc-400 focus:border-orange-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
          />
        </div>

        {/* Circular SVG Timer */}
        <div className="mt-7 flex flex-col items-center">
          <div className="relative flex h-60 w-60 items-center justify-center">
            <svg viewBox="0 0 240 240" className="h-full w-full -rotate-90">
              <circle
                cx="120"
                cy="120"
                r={ringRadius}
                fill="none"
                stroke="currentColor"
                strokeWidth="12"
                className="text-zinc-100 dark:text-zinc-800"
              />
              <circle
                cx="120"
                cy="120"
                r={ringRadius}
                fill="none"
                stroke={phase === "focus" ? "#EA580C" : "#10B981"}
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={strokeDashoffset}
                className="transition-all duration-700 ease-out"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-[11px] font-bold tracking-wider text-zinc-400">
                {phase === "focus" ? t.focusblock.focusBlockTag : t.focusblock.shortBreakTag}
              </span>
              <span
                dir="ltr"
                className="mt-1 text-5xl font-extrabold tabular-nums tracking-tight text-zinc-950 dark:text-white"
              >
                {formatClock(secondsLeft)}
              </span>
              <span className="mt-1 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                {isRunning ? t.focusblock.inProgress : t.focusblock.paused}
              </span>
            </div>
          </div>

          {/* Primary Controls */}
          <div className="mt-6 flex items-center gap-3">
            <button
              type="button"
              onClick={resetTimer}
              className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-zinc-100 text-zinc-600 transition hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
              aria-label={t.focusblock.resetTitle}
              title={t.focusblock.resetTitle}
            >
              <RotateCcw className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => {
                setCompletionBanner(null);
                setIsRunning((prev) => !prev);
              }}
              className={`inline-flex h-14 min-w-[152px] items-center justify-center gap-2 rounded-full px-7 text-sm font-bold text-white shadow-lg transition active:scale-95 ${
                phase === "focus"
                  ? "bg-gradient-to-r from-amber-500 to-orange-600 shadow-orange-500/25 hover:brightness-105"
                  : "bg-gradient-to-r from-emerald-500 to-teal-600 shadow-emerald-500/25 hover:brightness-105"
              }`}
            >
              {isRunning ? (
                <>
                  <Pause className="h-5 w-5 fill-current" />
                  {t.focusblock.pause}
                </>
              ) : (
                <>
                  <Play className="h-5 w-5 fill-current rtl:rotate-180" />
                  {secondsLeft < totalPhaseSeconds ? t.focusblock.resume : t.focusblock.start}
                </>
              )}
            </button>

            {phase === "focus" && (
              <button
                type="button"
                onClick={() => completePhase(true)}
                className="inline-flex h-12 items-center justify-center gap-1 rounded-full bg-zinc-100 px-3.5 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                title={t.focusblock.finishTitle}
              >
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                <span className="hidden sm:inline">{t.focusblock.finish}</span>
              </button>
            )}
          </div>

          {completionBanner && (
            <div className="mt-5 rounded-2xl bg-emerald-500/10 px-4 py-2.5 text-center text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              {completionBanner}
            </div>
          )}
        </div>
      </section>

      {/* Daily Completed Sessions Log */}
      <section className="mt-6">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="text-start">
            <h3 className="text-base font-bold text-zinc-950 dark:text-white">
              {t.focusblock.todaySessionsTitle}
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {interpolate(t.focusblock.sessionsSummary, {
                today: hydrated ? todaySessions.length : 0,
                total: hydrated ? sessions.length : 0,
              })}
            </p>
          </div>
          <button
            type="button"
            onClick={() => playCompletionChime()}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-zinc-600 ring-1 ring-zinc-200 transition hover:bg-zinc-50 dark:bg-zinc-900 dark:text-zinc-300 dark:ring-zinc-800"
          >
            <Volume2 className="h-3.5 w-3.5 text-orange-500" />
            {t.focusblock.testAlert}
          </button>
        </div>

        {hydrated && todaySessions.length === 0 ? (
          <div className="app-card px-6 py-10 text-center">
            <p className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">
              {t.focusblock.emptyTodayTitle}
            </p>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              {t.focusblock.emptyTodayHint}
            </p>
          </div>
        ) : (
          <div className="app-card divide-y divide-zinc-100 overflow-hidden dark:divide-zinc-800/80">
            {todaySessions.map((session) => (
              <div
                key={session.id}
                className="flex items-center justify-between gap-3 px-4 py-3.5 text-start"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-500/15 text-orange-600 dark:text-orange-400">
                    <CheckCircle2 className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      {session.task}
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      {interpolate(t.focusblock.minFocusSuffix, { min: session.durationMin })} ·{" "}
                      {formatTimeOfDay(session.completedAt)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setSessions((prev) => prev.filter((item) => item.id !== session.id))
                  }
                  className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                  aria-label={t.common.delete}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </AppShell>
  );
}
