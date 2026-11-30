"use client";

import type { Locale } from "./i18n";

export const OPENAI_KEY_STORAGE = "dailyos_openai_api_key";

export function getOpenAIKey(): string {
  if (typeof window === "undefined") return "";
  try {
    return (window.localStorage.getItem(OPENAI_KEY_STORAGE) || "").trim();
  } catch {
    return "";
  }
}

export function setOpenAIKey(key: string): void {
  if (typeof window === "undefined") return;
  const trimmed = key.trim();
  try {
    if (!trimmed) {
      window.localStorage.removeItem(OPENAI_KEY_STORAGE);
    } else {
      window.localStorage.setItem(OPENAI_KEY_STORAGE, trimmed);
    }
    window.dispatchEvent(new CustomEvent("dailyos-openai-key-changed"));
  } catch {
    // ignore
  }
}

/**
 * Local heuristic action-item extractor supporting both Arabic and English (100% offline).
 */
export function extractActionItemsLocally(transcript: string): string[] {
  const cleaned = transcript.replace(/\s+/g, " ").trim();
  if (!cleaned) return [];

  const isArabic = /[\u0600-\u06FF]/.test(cleaned);

  const rawClauses = cleaned
    .split(
      isArabic
        ? /(?:[.!?؟،؛\n]+|\s+(?:وكذلك|وأيضاً|وأيضا|و أيضاً|و ايضا|ثم|وبعدين|وبعد ذلك|كمان|وكمان)\s+)/
        : /(?:[.!?]+|\b(?:and also|also|then|next|plus)\b|;|\n)/i
    )
    .map((s) => s.trim())
    .filter((s) => s.length >= 4);

  const enActionVerbs =
    /\b(need to|have to|remember to|don't forget|must|should|todo|to-do|call|email|send|buy|pick up|schedule|book|finish|update|review|prepare|pay|check|follow up|ask|create|fix|draft|order|cancel|renew|text|message|meet|plan|write)\b/i;

  const arActionVerbs =
    /(لازم|يجب|تذكر|لا تنس|لا تنسى|أحتاج|احتاج|محتاج|مهمة|اتصل|أتصل|اتصال|أرسل|ارسل|إرسال|راسل|اشتر|اشتري|أشتري|شراء|احجز|حجز|حدد موعد|راجع|أراجع|مراجعة|أكمل|اكمل|جهز|أجهز|ادفع|أدفع|دفع|تابع|أتابع|اكتب|أكتب|اطلب|أطلب|إلغاء|تجديد|رتب|نظف|ذاكر|اشحن|أشحن|تحديث|تأكيد)/;

  const picked: string[] = [];
  for (const clause of rawClauses) {
    if (isArabic) {
      if (arActionVerbs.test(clause)) {
        const normalized = clause
          .replace(/^(و|ف)?\s*(لازم|يجب أن|يجب ان|يجب|تذكر أن|تذكر ان|تذكر|لا تنسى|لا تنس|أحتاج أن|احتاج ان|أحتاج|احتاج|محتاج|أبغى|عايز)\s+/u, "")
          .replace(/^(و|ثم|أيضاً|ايضا|كمان)\s+/u, "")
          .trim();
        if (normalized.length >= 3 && !picked.includes(normalized)) {
          picked.push(normalized);
        }
      }
    } else if (enActionVerbs.test(clause)) {
      const normalized = clause
        .replace(
          /^(i\s+)?(need to|have to|should|must|remember to|don't forget to|want to|gotta)\s+/i,
          ""
        )
        .replace(/^(so|and|but|also|okay|um|uh)\s+/i, "")
        .trim();
      if (normalized.length >= 4) {
        const capitalized = normalized.charAt(0).toUpperCase() + normalized.slice(1);
        if (!picked.includes(capitalized)) {
          picked.push(capitalized);
        }
      }
    }
  }

  if (picked.length === 0) {
    return rawClauses
      .slice(0, 3)
      .map((s) => (isArabic ? s : s.charAt(0).toUpperCase() + s.slice(1)));
  }

  return picked.slice(0, 6);
}

/**
 * Transcribe audio with OpenAI Whisper, then extract crisp action items with gpt-4o-mini.
 */
export async function transcribeWithOpenAI(
  audioBlob: Blob,
  apiKey: string,
  preferredLang: Locale = "ar"
): Promise<{ transcript: string; actionItems: string[]; title: string }> {
  const ext = audioBlob.type.includes("mp4")
    ? "m4a"
    : audioBlob.type.includes("ogg")
      ? "ogg"
      : "webm";

  const formData = new FormData();
  formData.append("file", audioBlob, `voice-note.${ext}`);
  formData.append("model", "whisper-1");
  formData.append("language", preferredLang === "ar" ? "ar" : "en");

  const transcribeRes = await fetch("https://api.openai.com/v1/audio/transcriptions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    body: formData,
  });

  if (!transcribeRes.ok) {
    const errText = await transcribeRes.text().catch(() => "");
    throw new Error(`OpenAI Whisper error (${transcribeRes.status}): ${errText.slice(0, 140)}`);
  }

  const data = (await transcribeRes.json()) as { text?: string };
  const transcript = (data.text || "").trim();

  if (!transcript) {
    return {
      transcript: "",
      actionItems: [],
      title: preferredLang === "ar" ? "ملاحظة صوتية" : "Voice Note",
    };
  }

  try {
    const chatRes = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              'Turn spoken voice notes into structured JSON in the same language as the transcript: {"title": "3-6 word summary", "actionItems": ["concise imperative bullet 1", ...]}. Keep actionItems between 1 and 5 items.',
          },
          { role: "user", content: transcript },
        ],
        temperature: 0.2,
      }),
    });

    if (chatRes.ok) {
      const chatData = (await chatRes.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const content = chatData.choices?.[0]?.message?.content;
      if (content) {
        const parsed = JSON.parse(content) as { title?: string; actionItems?: string[] };
        return {
          transcript,
          title: parsed.title?.trim() || generateLocalNoteTitle(transcript, preferredLang),
          actionItems:
            Array.isArray(parsed.actionItems) && parsed.actionItems.length > 0
              ? parsed.actionItems.map((i) => String(i).trim()).filter(Boolean)
              : extractActionItemsLocally(transcript),
        };
      }
    }
  } catch {
    // Graceful fallback to local bullet extraction
  }

  return {
    transcript,
    title: generateLocalNoteTitle(transcript, preferredLang),
    actionItems: extractActionItemsLocally(transcript),
  };
}

export function generateLocalNoteTitle(transcript: string, lang: Locale = "en"): string {
  const words = transcript
    .replace(/[^\p{L}\p{N}\s'-]/gu, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return lang === "ar" ? "ملاحظة صوتية" : "Voice Note";
  const snippet = words.slice(0, 5).join(" ");
  const hasArabic = /[\u0600-\u06FF]/.test(snippet);
  const formatted = hasArabic ? snippet : snippet.charAt(0).toUpperCase() + snippet.slice(1);
  return formatted + (words.length > 5 ? "..." : "");
}

export type ExpenseCategory = "Food" | "Transport" | "Bills" | "Other";

/**
 * Bilingual expense auto-categorizer supporting Arabic & English keywords.
 */
export function inferExpenseCategory(text: string): ExpenseCategory {
  const lower = text.toLowerCase();

  // Food (English + Arabic)
  if (
    /\b(coffee|cafe|starbucks|lunch|dinner|breakfast|grocery|groceries|market|pizza|burger|sushi|restaurant|bakery|food|drink|uber eats|doordash|chipotle|whole foods|trader joe|snack|tea|deli|bistro|kitchen)\b/.test(
      lower
    ) ||
    /(طعام|أكل|اكل|غداء|عشاء|فطور|إفطار|افطار|قهوة|كافيه|مقهى|مطعم|سوبرماركت|بقالة|خضار|فواكه|خبز|مخبز|عصير|شاي|بيتزا|برجر|شاورما|فول|طعمية|ساندوتش|وجبة|دجاج|لحم|سمك|حلويات)/.test(
      lower
    )
  ) {
    return "Food";
  }

  // Transport (English + Arabic)
  if (
    /\b(uber|lyft|taxi|gas|fuel|shell|chevron|metro|subway|train|bus|flight|airline|parking|toll|transit|car wash|auto|bike|scooter|grab)\b/.test(
      lower
    ) ||
    /(مواصلات|ترحيل|تكسي|تاكسي|أوبر|اوبر|كريم|تيراهال|بنزين|وقود|جازولين|بص|باص|قطار|مترو|طيران|تذكرة|موقف|سيارة|موتور|ركشة|أمجاد|امجاد|حافلة|مشوار|توصيل)/.test(
      lower
    )
  ) {
    return "Transport";
  }

  // Bills (English + Arabic)
  if (
    /\b(electric|water|internet|wifi|phone|rent|mortgage|utility|utilities|insurance|netflix|spotify|icloud|aws|subscription|bill|verizon|at&t|comcast|gas bill|heating|hoa)\b/.test(
      lower
    ) ||
    /(فواتير|فاتورة|إنترنت|انترنت|نت|واي فاي|كهرباء|ماء|مياه|إيجار|ايجار|هاتف|موبايل|جوال|رصيد|باقة|شحن|تأمين|اشتراك|غاز|صيانة|سداد|اتصالات|زين|سوداني|إم تي إن)/.test(
      lower
    )
  ) {
    return "Bills";
  }

  return "Other";
}

export interface ParsedReceipt {
  merchant: string;
  amount: number;
  category: ExpenseCategory;
  date: string;
  note: string;
  source: "openai-vision" | "local-fallback";
}

/**
 * Scan receipt photo with OpenAI Vision (gpt-4o-mini).
 */
export async function parseReceiptWithOpenAI(
  dataUrl: string,
  apiKey: string,
  fallbackDate: string,
  lang: Locale = "ar"
): Promise<ParsedReceipt> {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            'Extract receipt details as JSON: {"merchant": string, "amount": number, "category": "Food"|"Transport"|"Bills"|"Other", "date": "YYYY-MM-DD", "note": "short summary of items"}. Use positive numeric total for amount. Preserve Arabic merchant names if the receipt is in Arabic.',
        },
        {
          role: "user",
          content: [
            { type: "text", text: "Extract the total expense details from this receipt image." },
            { type: "image_url", image_url: { url: dataUrl } },
          ],
        },
      ],
      max_tokens: 300,
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`OpenAI Vision error (${res.status}): ${errText.slice(0, 140)}`);
  }

  const json = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = json.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("Empty response from OpenAI Vision");
  }

  const parsed = JSON.parse(content) as {
    merchant?: string;
    amount?: number;
    category?: string;
    date?: string;
    note?: string;
  };

  const validCategories: ExpenseCategory[] = ["Food", "Transport", "Bills", "Other"];
  const merchant = (
    parsed.merchant || (lang === "ar" ? "إيصال مشتريات" : "Receipt Purchase")
  ).trim();
  const category = validCategories.includes(parsed.category as ExpenseCategory)
    ? (parsed.category as ExpenseCategory)
    : inferExpenseCategory(`${merchant} ${parsed.note || ""}`);

  const dateValid = typeof parsed.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(parsed.date);

  return {
    merchant,
    amount: Number(parsed.amount) > 0 ? Number(Number(parsed.amount).toFixed(2)) : 0,
    category,
    date: dateValid ? (parsed.date as string) : fallbackDate,
    note: (
      parsed.note ||
      (lang === "ar" ? "تم المسح عبر OpenAI Vision" : "Scanned via OpenAI Vision")
    ).trim(),
    source: "openai-vision",
  };
}

/**
 * Local offline fallback receipt parser using filename heuristics.
 */
export function parseReceiptLocally(
  fileName: string,
  fallbackDate: string,
  lang: Locale = "ar"
): ParsedReceipt {
  const cleanName = fileName.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
  const priceMatch = cleanName.match(/\$?\s*(\d+(?:\.\d{1,2})?)/);
  const extractedAmount = priceMatch ? Number(priceMatch[1]) : 14.5;
  const merchantCandidate = cleanName
    .replace(/\$?\s*\d+(?:\.\d{1,2})?/g, "")
    .replace(/\b(receipt|img|photo|scan|screenshot|pxl|dsc)\b/gi, "")
    .trim();

  const merchant =
    merchantCandidate.length >= 2
      ? /[\u0600-\u06FF]/.test(merchantCandidate)
        ? merchantCandidate
        : merchantCandidate.replace(/\b\w/g, (c) => c.toUpperCase())
      : lang === "ar"
        ? "إيصال محلي"
        : "Local Receipt";

  const category = inferExpenseCategory(merchant);

  return {
    merchant,
    amount:
      extractedAmount > 0 && extractedAmount < 100000
        ? Number(extractedAmount.toFixed(2))
        : 14.5,
    category,
    date: fallbackDate,
    note:
      lang === "ar"
        ? "تحليل محلي (أضف مفتاح OpenAI من الإعدادات لقراءة الصور بالذكاء)"
        : "Parsed locally (add OpenAI key in Settings for Vision OCR)",
    source: "local-fallback",
  };
}
