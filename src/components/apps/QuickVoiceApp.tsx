"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  CheckCircle2,
  Circle,
  Clock,
  Copy,
  FileText,
  Loader2,
  Mic,
  Plus,
  Search,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  Wand2,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { OpenAISettingsModal } from "@/components/OpenAISettingsModal";
import { useLanguage } from "@/components/LanguageProvider";
import { getAppById } from "@/lib/apps";
import { interpolate } from "@/lib/i18n";
import {
  extractActionItemsLocally,
  generateLocalNoteTitle,
  getOpenAIKey,
  transcribeWithOpenAI,
} from "@/lib/openai";
import { useLocalStorage } from "@/lib/storage";

interface ActionItem {
  id: string;
  text: string;
  done: boolean;
}

interface VoiceNote {
  id: string;
  title: string;
  transcript: string;
  actionItems: ActionItem[];
  createdAt: string;
  durationSec: number;
  engine: "openai-whisper" | "web-speech" | "manual";
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

const STARTER_NOTES: VoiceNote[] = [
  {
    id: "qv-starter-1",
    title: "ملخص اجتماع الفريق الأسبوعي",
    transcript:
      "تذكر أرسل لسارة خطة الإطلاق المحدثة قبل الساعة الثالثة، ولازم أراجع نموذج الشاشة الرئيسية وأحدد موعد اجتماع التصميم يوم الخميس صباحاً.",
    actionItems: [
      { id: "a1", text: "إرسال خطة الإطلاق المحدثة لسارة قبل الساعة 3", done: false },
      { id: "a2", text: "مراجعة نموذج الشاشة الرئيسية", done: true },
      { id: "a3", text: "تحديد موعد اجتماع التصميم يوم الخميس صباحاً", done: false },
    ],
    createdAt: new Date(Date.now() - 1000 * 60 * 95).toISOString(),
    durationSec: 18,
    engine: "web-speech",
  },
  {
    id: "qv-starter-2",
    title: "Weekly groceries & errands",
    transcript:
      "Pick up oat milk, coffee beans, and avocados on the way home. Don't forget to book the dentist appointment and order a spare USB-C cable.",
    actionItems: [
      { id: "b1", text: "Pick up oat milk, coffee beans, and avocados", done: false },
      { id: "b2", text: "Book the dentist appointment", done: false },
      { id: "b3", text: "Order a spare USB-C cable", done: false },
    ],
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(),
    durationSec: 12,
    engine: "web-speech",
  },
];

const WAVE_BAR_DELAYS = [
  "0ms",
  "110ms",
  "220ms",
  "90ms",
  "310ms",
  "160ms",
  "40ms",
  "260ms",
  "140ms",
  "340ms",
  "70ms",
  "190ms",
];

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function QuickVoiceApp() {
  const app = getAppById("quickvoice");
  const { lang, t } = useLanguage();
  const [notes, setNotes, hydrated] = useLocalStorage<VoiceNote[]>(
    "dailyos_quickvoice_notes",
    STARTER_NOTES
  );

  const [hasOpenAIKey, setHasOpenAIKey] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingLabel, setProcessingLabel] = useState("");
  const [elapsedSec, setElapsedSec] = useState(0);
  const [liveTranscript, setLiveTranscript] = useState("");
  const [notice, setNotice] = useState<{ type: "info" | "error"; text: string } | null>(null);

  const [showManualBox, setShowManualBox] = useState(false);
  const [manualText, setManualText] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [addingTodoFor, setAddingTodoFor] = useState<string | null>(null);
  const [newTodoText, setNewTodoText] = useState("");
  const [sessionAudioUrls, setSessionAudioUrls] = useState<Record<string, string>>({});

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const finalTranscriptRef = useRef("");
  const interimTranscriptRef = useRef("");
  const elapsedRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const activeSpeechLang = lang === "ar" ? "ar-SA" : "en-US";

  useEffect(() => {
    setHasOpenAIKey(Boolean(getOpenAIKey()));
    const sync = () => setHasOpenAIKey(Boolean(getOpenAIKey()));
    window.addEventListener("dailyos-openai-key-changed", sync);
    return () => window.removeEventListener("dailyos-openai-key-changed", sync);
  }, []);

  useEffect(() => {
    if (recognitionRef.current) {
      recognitionRef.current.lang = activeSpeechLang;
    }
  }, [activeSpeechLang]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      recognitionRef.current?.stop();
      mediaStreamRef.current?.getTracks().forEach((tr) => tr.stop());
    };
  }, []);

  const formatTimestamp = (iso: string): string => {
    try {
      const dt = new Date(iso);
      return new Intl.DateTimeFormat(t.localeTag, {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      }).format(dt);
    } catch {
      return "";
    }
  };

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter(
      (note) =>
        note.title.toLowerCase().includes(q) ||
        note.transcript.toLowerCase().includes(q) ||
        note.actionItems.some((item) => item.text.toLowerCase().includes(q))
    );
  }, [notes, searchQuery]);

  const totalPendingActions = useMemo(
    () =>
      notes.reduce(
        (sum, note) => sum + note.actionItems.filter((a) => !a.done).length,
        0
      ),
    [notes]
  );

  const startRecording = async () => {
    setNotice(null);
    finalTranscriptRef.current = "";
    interimTranscriptRef.current = "";
    audioChunksRef.current = [];
    elapsedRef.current = 0;
    setLiveTranscript("");
    setElapsedSec(0);

    let stream: MediaStream | null = null;
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;

        if (typeof MediaRecorder !== "undefined") {
          const recorder = new MediaRecorder(stream);
          recorder.ondataavailable = (event) => {
            if (event.data && event.data.size > 0) {
              audioChunksRef.current.push(event.data);
            }
          };
          recorder.start(250);
          mediaRecorderRef.current = recorder;
        }
      }
    } catch {
      setNotice({
        type: "error",
        text: t.quickvoice.micBlocked,
      });
      setShowManualBox(true);
      return;
    }

    // Start Web Speech API synced to active language (ar-SA / en-US) with live interimResults
    const win = window as Window & {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (SpeechRec) {
      try {
        const recognition = new SpeechRec();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = activeSpeechLang;
        recognition.onresult = (event) => {
          let interim = "";
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const chunk = event.results[i][0]?.transcript || "";
            if (event.results[i].isFinal) {
              finalTranscriptRef.current += `${chunk.trim()} `;
            } else {
              interim += chunk;
            }
          }
          interimTranscriptRef.current = interim;
          setLiveTranscript(`${finalTranscriptRef.current}${interim}`.trim());
        };
        recognition.onerror = () => {
          // Non-fatal: MediaRecorder still captures audio
        };
        recognition.start();
        recognitionRef.current = recognition;
      } catch {
        // Ignore if SpeechRecognition fails to initialize
      }
    }

    setIsRecording(true);
    timerRef.current = setInterval(() => {
      elapsedRef.current += 1;
      setElapsedSec(elapsedRef.current);
    }, 1000);
  };

  const stopRecording = async () => {
    if (!isRecording) return;
    setIsRecording(false);

    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    recognitionRef.current = null;

    const durationSec = Math.max(1, elapsedRef.current);
    setIsProcessing(true);

    const apiKey = getOpenAIKey();
    setProcessingLabel(
      apiKey ? t.quickvoice.transcribingWhisper : t.quickvoice.extractingLocal
    );

    const audioBlob = await new Promise<Blob | null>((resolve) => {
      const recorder = mediaRecorderRef.current;
      if (!recorder || recorder.state === "inactive") {
        resolve(
          audioChunksRef.current.length > 0
            ? new Blob(audioChunksRef.current, { type: "audio/webm" })
            : null
        );
        return;
      }
      recorder.onstop = () => {
        const blob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        resolve(blob);
      };
      recorder.stop();
    });

    mediaStreamRef.current?.getTracks().forEach((tr) => tr.stop());
    mediaStreamRef.current = null;
    mediaRecorderRef.current = null;

    const noteId = `qv-${Date.now()}`;
    let audioObjectUrl: string | null = null;
    if (audioBlob && audioBlob.size > 0) {
      audioObjectUrl = URL.createObjectURL(audioBlob);
    }

    const localSpeechText = `${finalTranscriptRef.current} ${interimTranscriptRef.current}`.trim();

    try {
      if (apiKey && audioBlob && audioBlob.size > 0) {
        const result = await transcribeWithOpenAI(audioBlob, apiKey, lang);
        const transcript =
          result.transcript ||
          localSpeechText ||
          (lang === "ar" ? "تم التقاط تسجيل صوتي." : "Voice recording captured.");
        const items =
          result.actionItems.length > 0
            ? result.actionItems
            : extractActionItemsLocally(transcript);
        const newNote: VoiceNote = {
          id: noteId,
          title: result.title || generateLocalNoteTitle(transcript, lang),
          transcript,
          actionItems: items.map((text, idx) => ({
            id: `${noteId}-item-${idx}`,
            text,
            done: false,
          })),
          createdAt: new Date().toISOString(),
          durationSec,
          engine: "openai-whisper",
        };
        setNotes((prev) => [newNote, ...prev]);
        if (audioObjectUrl) {
          setSessionAudioUrls((prev) => ({ ...prev, [noteId]: audioObjectUrl! }));
        }
        setNotice({ type: "info", text: t.quickvoice.whisperSuccess });
      } else {
        const transcript = localSpeechText;
        if (!transcript) {
          setNotice({
            type: "info",
            text: t.quickvoice.localNoSpeech,
          });
          setShowManualBox(true);
        } else {
          const items = extractActionItemsLocally(transcript);
          const newNote: VoiceNote = {
            id: noteId,
            title: generateLocalNoteTitle(transcript, lang),
            transcript,
            actionItems: items.map((text, idx) => ({
              id: `${noteId}-item-${idx}`,
              text,
              done: false,
            })),
            createdAt: new Date().toISOString(),
            durationSec,
            engine: "web-speech",
          };
          setNotes((prev) => [newNote, ...prev]);
          if (audioObjectUrl) {
            setSessionAudioUrls((prev) => ({ ...prev, [noteId]: audioObjectUrl! }));
          }
          setNotice({ type: "info", text: t.quickvoice.localSuccess });
        }
      }
    } catch (err) {
      const fallbackText =
        localSpeechText ||
        (lang === "ar"
          ? "تم تسجيل ملاحظة صوتية (تعذر الاتصال بـ OpenAI — يمكنك التعديل محلياً)."
          : "Voice memo recorded (OpenAI request failed — edit transcript anytime).");
      const items = extractActionItemsLocally(fallbackText);
      const newNote: VoiceNote = {
        id: noteId,
        title: generateLocalNoteTitle(fallbackText, lang),
        transcript: fallbackText,
        actionItems: items.map((text, idx) => ({
          id: `${noteId}-item-${idx}`,
          text,
          done: false,
        })),
        createdAt: new Date().toISOString(),
        durationSec,
        engine: "web-speech",
      };
      setNotes((prev) => [newNote, ...prev]);
      if (audioObjectUrl) {
        setSessionAudioUrls((prev) => ({ ...prev, [noteId]: audioObjectUrl! }));
      }
      setNotice({
        type: "error",
        text: `${err instanceof Error ? err.message : "Whisper error"} — ${t.quickvoice.whisperFallbackError}`,
      });
    } finally {
      setIsProcessing(false);
      setProcessingLabel("");
      setLiveTranscript("");
      setElapsedSec(0);
    }
  };

  const handleSaveManualNote = (e: React.FormEvent) => {
    e.preventDefault();
    const text = manualText.trim();
    if (!text) return;
    const noteId = `qv-${Date.now()}`;
    const items = extractActionItemsLocally(text);
    const newNote: VoiceNote = {
      id: noteId,
      title: generateLocalNoteTitle(text, lang),
      transcript: text,
      actionItems: items.map((itemText, idx) => ({
        id: `${noteId}-item-${idx}`,
        text: itemText,
        done: false,
      })),
      createdAt: new Date().toISOString(),
      durationSec: Math.max(4, Math.round(text.split(/\s+/).length / 2.4)),
      engine: "manual",
    };
    setNotes((prev) => [newNote, ...prev]);
    setManualText("");
    setShowManualBox(false);
    setNotice({ type: "info", text: t.quickvoice.manualSaved });
  };

  const toggleActionItem = (noteId: string, itemId: string) => {
    setNotes((prev) =>
      prev.map((note) =>
        note.id !== noteId
          ? note
          : {
              ...note,
              actionItems: note.actionItems.map((item) =>
                item.id === itemId ? { ...item, done: !item.done } : item
              ),
            }
      )
    );
  };

  const addActionItem = (noteId: string) => {
    const trimmed = newTodoText.trim();
    if (!trimmed) return;
    setNotes((prev) =>
      prev.map((note) =>
        note.id !== noteId
          ? note
          : {
              ...note,
              actionItems: [
                ...note.actionItems,
                { id: `${noteId}-${Date.now()}`, text: trimmed, done: false },
              ],
            }
      )
    );
    setNewTodoText("");
    setAddingTodoFor(null);
  };

  const deleteNote = (noteId: string) => {
    setNotes((prev) => prev.filter((n) => n.id !== noteId));
  };

  const copyNote = async (note: VoiceNote) => {
    const formatted = `${note.title}\n\n${note.transcript}\n\n${note.actionItems
      .map((a) => `- [${a.done ? "x" : " "}] ${a.text}`)
      .join("\n")}`;
    try {
      await navigator.clipboard.writeText(formatted);
      setCopiedId(note.id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // ignore
    }
  };

  return (
    <AppShell
      app={app}
      onOpenSettings={() => setSettingsOpen(true)}
      hasOpenAIKey={hasOpenAIKey}
    >
      {/* Recorder Hero Panel */}
      <section className="app-card overflow-hidden p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-start">
            <h2 className="text-lg font-bold tracking-tight text-zinc-950 dark:text-white">
              {t.quickvoice.studioTitle}
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {t.quickvoice.studioSubtitle}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              dir="ltr"
              className="rounded-full bg-rose-500/10 px-2.5 py-1 text-[11px] font-bold text-rose-700 dark:text-rose-300"
            >
              {activeSpeechLang}
            </span>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                hasOpenAIKey
                  ? "bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/25 dark:text-emerald-300"
                  : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {hasOpenAIKey ? t.quickvoice.whisperActive : t.quickvoice.localMode}
            </button>
          </div>
        </div>

        {/* Center Animated Mic Button */}
        <div className="mt-7 flex flex-col items-center">
          <div className="relative flex items-center justify-center">
            {isRecording && (
              <>
                <span className="animate-pulse-ring absolute h-28 w-28 rounded-full bg-rose-500/35" />
                <span
                  className="animate-pulse-ring absolute h-28 w-28 rounded-full bg-rose-500/25"
                  style={{ animationDelay: "0.55s" }}
                />
              </>
            )}

            <button
              type="button"
              disabled={isProcessing}
              onClick={isRecording ? stopRecording : startRecording}
              aria-label={isRecording ? t.quickvoice.stopRec : t.quickvoice.startRec}
              className={`relative z-10 flex h-24 w-24 items-center justify-center rounded-full shadow-lg transition duration-200 active:scale-95 disabled:opacity-60 ${
                isRecording
                  ? "bg-zinc-950 text-white shadow-rose-500/30 dark:bg-white dark:text-zinc-950"
                  : "bg-gradient-to-br from-rose-500 to-pink-600 text-white shadow-rose-500/30 hover:scale-[1.03]"
              }`}
            >
              {isProcessing ? (
                <Loader2 className="h-9 w-9 animate-spin" />
              ) : isRecording ? (
                <Square className="h-8 w-8 fill-current" />
              ) : (
                <Mic className="h-9 w-9" />
              )}
            </button>
          </div>

          {/* Animated Waveform / Processing State */}
          <div className="mt-5 min-h-[44px] w-full max-w-md text-center">
            {isRecording ? (
              <div className="flex flex-col items-center gap-2.5">
                <div className="flex h-8 items-center justify-center gap-1.5" aria-hidden="true">
                  {WAVE_BAR_DELAYS.map((delay, i) => (
                    <span
                      key={i}
                      className="animate-wave-bar h-full w-1.5 origin-center rounded-full bg-gradient-to-t from-rose-500 to-pink-400"
                      style={{ animationDelay: delay }}
                    />
                  ))}
                </div>
                <div className="inline-flex items-center gap-2 rounded-full bg-rose-500/10 px-3 py-1 text-xs font-bold tabular-nums text-rose-600 dark:text-rose-400">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-rose-500" />
                  <span>{t.quickvoice.recordingLabel}</span>
                  <span>·</span>
                  <span dir="ltr">{formatDuration(elapsedSec)}</span>
                </div>
                {liveTranscript && (
                  <p className="mt-1 w-full rounded-2xl bg-zinc-50 px-4 py-2.5 text-start text-xs leading-relaxed text-zinc-700 dark:bg-zinc-800/70 dark:text-zinc-200">
                    &ldquo;{liveTranscript}&rdquo;
                  </p>
                )}
              </div>
            ) : isProcessing ? (
              <div className="inline-flex items-center gap-2 rounded-full bg-indigo-500/10 px-4 py-2 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                {processingLabel}
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2">
                <p className="text-sm font-medium text-zinc-600 dark:text-zinc-300">
                  {t.quickvoice.tapToRecord}
                </p>
                <button
                  type="button"
                  onClick={() => setShowManualBox((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 hover:underline dark:text-rose-400"
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  {showManualBox ? t.quickvoice.hideManual : t.quickvoice.showManual}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Optional Quick Text Input Fallback */}
        {showManualBox && !isRecording && (
          <form
            onSubmit={handleSaveManualNote}
            className="mt-5 rounded-2xl border border-zinc-200 bg-zinc-50 p-4 text-start dark:border-zinc-800 dark:bg-zinc-950/60"
          >
            <label
              htmlFor="manual-voice-note"
              className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
            >
              {t.quickvoice.manualLabel}
            </label>
            <textarea
              id="manual-voice-note"
              rows={3}
              value={manualText}
              onChange={(e) => setManualText(e.target.value)}
              placeholder={t.quickvoice.manualPlaceholder}
              className="mt-2 w-full rounded-xl border border-zinc-200 bg-white p-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
            />
            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowManualBox(false)}
                className="rounded-xl px-3 py-1.5 text-xs font-semibold text-zinc-500 hover:bg-zinc-200/70 dark:hover:bg-zinc-800"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-700"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {t.quickvoice.saveAndExtract}
              </button>
            </div>
          </form>
        )}

        {notice && (
          <div
            className={`mt-4 rounded-2xl px-4 py-2.5 text-start text-xs font-medium ${
              notice.type === "error"
                ? "bg-rose-500/10 text-rose-700 dark:text-rose-300"
                : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
            }`}
          >
            {notice.text}
          </div>
        )}
      </section>

      {/* Stats + Search Strip */}
      <section className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
          <span className="rounded-full bg-white px-3 py-1.5 shadow-sm ring-1 ring-zinc-200/80 dark:bg-zinc-900 dark:ring-zinc-800">
            {interpolate(t.quickvoice.savedNotesCount, { count: hydrated ? notes.length : 0 })}
          </span>
          <span className="rounded-full bg-white px-3 py-1.5 shadow-sm ring-1 ring-zinc-200/80 dark:bg-zinc-900 dark:ring-zinc-800">
            {interpolate(t.quickvoice.openActionsCount, {
              count: hydrated ? totalPendingActions : 0,
            })}
          </span>
        </div>

        <div className="relative sm:w-64">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.quickvoice.searchPlaceholder}
            className="w-full rounded-full border border-zinc-200 bg-white py-2 pe-3.5 ps-9 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-rose-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
          />
        </div>
      </section>

      {/* Saved Notes List */}
      <section className="mt-4 space-y-4">
        {hydrated && filteredNotes.length === 0 ? (
          <div className="app-card flex flex-col items-center justify-center px-6 py-14 text-center">
            <FileText className="h-8 w-8 text-zinc-300 dark:text-zinc-700" />
            <p className="mt-3 text-sm font-semibold text-zinc-700 dark:text-zinc-300">
              {searchQuery ? t.quickvoice.emptySearch : t.quickvoice.emptyDefault}
            </p>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              {t.quickvoice.emptyHint}
            </p>
          </div>
        ) : (
          filteredNotes.map((note) => {
            const doneCount = note.actionItems.filter((a) => a.done).length;
            const audioUrl = sessionAudioUrls[note.id];
            return (
              <article key={note.id} className="app-card p-5 text-start">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-zinc-950 dark:text-white">
                        {note.title}
                      </h3>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          note.engine === "openai-whisper"
                            ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                            : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
                        }`}
                      >
                        {note.engine === "openai-whisper"
                          ? t.quickvoice.engineWhisper
                          : note.engine === "manual"
                            ? t.quickvoice.engineManual
                            : t.quickvoice.engineLocal}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center gap-3 text-[11px] text-zinc-400">
                      <span>{formatTimestamp(note.createdAt)}</span>
                      <span dir="ltr" className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {formatDuration(note.durationSec)}
                      </span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => copyNote(note)}
                      className="rounded-xl p-2 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                      title={t.quickvoice.copyTitle}
                    >
                      {copiedId === note.id ? (
                        <Check className="h-4 w-4 text-emerald-500" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteNote(note.id)}
                      className="rounded-xl p-2 text-zinc-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                      title={t.quickvoice.deleteTitle}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {audioUrl && (
                  <div className="mt-3 flex items-center gap-2 rounded-2xl bg-zinc-50 px-3 py-2 dark:bg-zinc-800/60">
                    <Volume2 className="h-4 w-4 shrink-0 text-rose-500" />
                    <audio controls src={audioUrl} className="h-8 w-full" />
                  </div>
                )}

                <p className="mt-3 rounded-2xl bg-zinc-50/90 p-3.5 text-sm leading-relaxed text-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-300">
                  {note.transcript}
                </p>

                {/* Bullet-point Action Items */}
                <div className="mt-4">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      {interpolate(t.quickvoice.actionItemsTitle, {
                        done: doneCount,
                        total: note.actionItems.length,
                      })}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setAddingTodoFor(addingTodoFor === note.id ? null : note.id);
                        setNewTodoText("");
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:underline dark:text-rose-400"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {t.quickvoice.addItem}
                    </button>
                  </div>

                  <ul className="space-y-1.5">
                    {note.actionItems.map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => toggleActionItem(note.id, item.id)}
                          className="flex w-full items-start gap-2.5 rounded-xl px-2 py-1.5 text-start text-sm transition hover:bg-zinc-50 dark:hover:bg-zinc-800/60"
                        >
                          {item.done ? (
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                          ) : (
                            <Circle className="mt-0.5 h-4 w-4 shrink-0 text-zinc-300 dark:text-zinc-600" />
                          )}
                          <span
                            className={
                              item.done
                                ? "text-zinc-400 line-through dark:text-zinc-500"
                                : "text-zinc-800 dark:text-zinc-200"
                            }
                          >
                            {item.text}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>

                  {addingTodoFor === note.id && (
                    <div className="mt-2 flex gap-2">
                      <input
                        type="text"
                        value={newTodoText}
                        onChange={(e) => setNewTodoText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            addActionItem(note.id);
                          }
                        }}
                        placeholder={t.quickvoice.addItemPlaceholder}
                        className="flex-1 rounded-xl border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-900 focus:border-rose-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                      />
                      <button
                        type="button"
                        onClick={() => addActionItem(note.id)}
                        className="rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                      >
                        {t.common.add}
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })
        )}
      </section>

      <OpenAISettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        appName={t.apps.quickvoice.name}
        featureDescription={t.quickvoice.aiSettingsDesc}
        onKeyUpdated={(hasKey) => setHasOpenAIKey(hasKey)}
      />
    </AppShell>
  );
}
