"use client";

import React, { useEffect, useState } from "react";
import { Check, Eye, EyeOff, KeyRound, ShieldCheck, Sparkles, Trash2, X } from "lucide-react";
import { getOpenAIKey, setOpenAIKey } from "@/lib/openai";
import { useLanguage } from "./LanguageProvider";
import { interpolate } from "@/lib/i18n";

interface OpenAISettingsModalProps {
  open: boolean;
  onClose: () => void;
  appName: string;
  featureDescription: string;
  onKeyUpdated?: (hasKey: boolean) => void;
}

export function OpenAISettingsModal({
  open,
  onClose,
  appName,
  featureDescription,
  onKeyUpdated,
}: OpenAISettingsModalProps) {
  const { t } = useLanguage();
  const [inputKey, setInputKey] = useState("");
  const [savedKey, setSavedKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const current = getOpenAIKey();
    setSavedKey(current);
    setInputKey(current);
    setStatusMessage(null);
  }, [open]);

  if (!open) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputKey.trim();
    setOpenAIKey(trimmed);
    setSavedKey(trimmed);
    onKeyUpdated?.(Boolean(trimmed));
    setStatusMessage(trimmed ? t.openaiModal.savedMsg : t.openaiModal.removedMsg);
    setTimeout(() => {
      onClose();
    }, 650);
  };

  const handleClear = () => {
    setOpenAIKey("");
    setInputKey("");
    setSavedKey("");
    onKeyUpdated?.(false);
    setStatusMessage(t.openaiModal.clearedMsg);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 backdrop-blur-sm sm:items-center"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl border border-zinc-200 bg-white p-6 text-start shadow-2xl dark:border-zinc-800 dark:bg-zinc-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-indigo-500/10 text-indigo-600 dark:bg-indigo-400/15 dark:text-indigo-400">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
                {interpolate(t.openaiModal.title, { app: appName })}
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {t.openaiModal.subtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
            aria-label={t.common.close}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 flex items-center justify-between rounded-2xl border border-zinc-200/80 bg-zinc-50 px-3.5 py-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-800/50">
          <span className="font-medium text-zinc-600 dark:text-zinc-300">
            {t.openaiModal.currentMode}
          </span>
          {savedKey ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-semibold text-emerald-700 dark:text-emerald-300">
              <Sparkles className="h-3 w-3" />
              {t.openaiModal.modeConnected}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-2.5 py-0.5 font-semibold text-amber-700 dark:text-amber-300">
              {t.openaiModal.modeFallback}
            </span>
          )}
        </div>

        <p className="mt-3.5 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
          {featureDescription} {t.openaiModal.fallbackHint}
        </p>

        <form onSubmit={handleSave} className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="dailyos-openai-key"
              className="block text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400"
            >
              {t.openaiModal.keyLabel}
            </label>
            <div className="relative mt-1.5">
              <input
                id="dailyos-openai-key"
                type={showKey ? "text" : "password"}
                dir="ltr"
                value={inputKey}
                onChange={(e) => setInputKey(e.target.value)}
                placeholder="sk-..."
                autoComplete="off"
                spellCheck={false}
                className="w-full rounded-2xl border border-zinc-200 bg-zinc-50 py-2.5 pe-11 ps-3.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-indigo-400 dark:focus:bg-zinc-950"
              />
              <button
                type="button"
                onClick={() => setShowKey((prev) => !prev)}
                className="absolute end-2.5 top-1/2 -translate-y-1/2 rounded-xl p-1.5 text-zinc-400 transition hover:bg-zinc-200/70 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                aria-label={showKey ? t.openaiModal.hideKey : t.openaiModal.showKey}
              >
                {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-2xl bg-indigo-50/70 p-3 text-[11px] leading-relaxed text-indigo-900/80 dark:bg-indigo-950/40 dark:text-indigo-200/80">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
            <span>{t.openaiModal.privacyNote}</span>
          </div>

          {statusMessage && (
            <div className="flex items-center gap-2 rounded-2xl bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
              <Check className="h-4 w-4 shrink-0" />
              <span>{statusMessage}</span>
            </div>
          )}

          <div className="flex items-center gap-2.5 pt-1">
            {savedKey && (
              <button
                type="button"
                onClick={handleClear}
                className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-rose-200 px-3.5 py-2.5 text-sm font-medium text-rose-600 transition hover:bg-rose-50 dark:border-rose-900/60 dark:text-rose-400 dark:hover:bg-rose-950/40"
              >
                <Trash2 className="h-4 w-4" />
                {t.common.clear}
              </button>
            )}
            <button
              type="submit"
              className="flex-1 rounded-2xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 active:scale-[0.99]"
            >
              {t.openaiModal.saveKey}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
