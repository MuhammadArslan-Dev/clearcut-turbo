import { htetPyqPaths, pick, type L10n } from "@/lib/data/htetPapers";
import type { Locale } from "@/lib/i18n/config";

// Interface copy for the HTET hub / paper / answer-key / article pages (phase 185).
// Page facts (dates, levels, subjects) live in lib/data/htetPapers.ts.

export const HTET_COPY = {
  home: { en: "Home", hi: "होम" },
  htet: { en: "HTET", hi: "HTET" },
  papers: { en: "Previous year papers", hi: "पिछले वर्षों के पेपर" },
  answerKey: { en: "Answer key", hi: "आंसर की" },
  blog: { en: "Blog", hi: "ब्लॉग" },
  updated: { en: "Updated", hi: "अपडेट" },
  mockTest: { en: "Start a mock test", hi: "मॉक टेस्ट शुरू करें" },
  mockTestHeading: { en: "Practise with PYQ-based mock tests", hi: "PYQ पर आधारित मॉक टेस्ट से प्रैक्टिस करें" },
  mockPaperHeading: { en: "Practise this paper as a timed test", hi: "इस पेपर को टाइमर के साथ टेस्ट की तरह हल करें" },
  mockPyqHeading: { en: "Practise PYQs as a timed test", hi: "PYQ को टाइमर वाले टेस्ट की तरह हल करें" },
  startMock: { en: "Start mock test", hi: "मॉक टेस्ट शुरू करें" },
  hub: {
    title: { en: "HTET 2026: dates, answer key and previous year papers", hi: "HTET 2026: तारीखें, आंसर की और पिछले वर्षों के पेपर" },
    description: {
      en: "HTET 2026 exam dates, admit card, answer key and result status, with previous year papers for Level 1, 2 and 3.",
      hi: "HTET 2026 की परीक्षा तारीखें, एडमिट कार्ड, आंसर की और रिज़ल्ट की स्थिति, लेवल 1, 2 और 3 के पिछले वर्षों के पेपर के साथ।",
    },
    h1: { en: "HTET 2026", hi: "HTET 2026" },
    sub: { en: "Haryana Teacher Eligibility Test", hi: "हरियाणा शिक्षक पात्रता परीक्षा" },
    answerKeyCta: { en: "HTET answer key 2026", hi: "HTET आंसर की 2026" },
    chooseLevel: { en: "Choose your level", hi: "अपना लेवल चुनें" },
    latest: { en: "Latest articles", hi: "ताज़ा लेख" },
    links: [
      { key: "papers", label: { en: "Previous year papers", hi: "पिछले वर्षों के पेपर" }, href: htetPyqPaths.list("level-3-pgt", 2025) },
      { key: "form", label: { en: "Application form", hi: "आवेदन फॉर्म" }, href: "/htet#levels" },
      { key: "syllabus", label: { en: "Syllabus", hi: "सिलेबस" }, href: "/htet#levels" },
      { key: "cutoff", label: { en: "Cutoff marks", hi: "कटऑफ मार्क्स" }, href: "/htet/cutoff-marks" },
    ],
  },
  list: {
    // Search title and description of the list pages. Each names its level (and year), so no two pages share a
    // description and the part that tells them apart comes first, before Google cuts the title.
    levelTitle: { en: "HTET {level} previous year papers", hi: "HTET {level} पिछले वर्षों के पेपर" },
    levelDescription: {
      en: "HTET {level} question papers for every year, with answer keys where they are available. Practise each paper as a timed mock test.",
      hi: "HTET {level} के हर साल के प्रश्न पत्र, जहां उपलब्ध हैं वहां आंसर की के साथ। हर पेपर को टाइमर वाले मॉक टेस्ट की तरह हल करें।",
    },
    yearTitle: { en: "HTET {level} {year} previous year papers", hi: "HTET {level} {year} पिछले वर्षों के पेपर" },
    yearDescription: {
      en: "HTET {level} {year} question papers, subject by subject. Open each paper as a PDF and practise it as a timed mock test.",
      hi: "HTET {level} {year} के प्रश्न पत्र, विषय के अनुसार। हर पेपर PDF में खोलें और टाइमर वाले मॉक टेस्ट की तरह हल करें।",
    },
    h1: { en: "HTET previous year papers", hi: "HTET पिछले वर्षों के पेपर" },
    intro: {
      en: "Pick your level and year. All subjects for that year are listed below.",
      hi: "अपना लेवल और साल चुनें। उस साल के सभी विषय नीचे दिए गए हैं।",
    },
    level: { en: "Level", hi: "लेवल" },
    year: { en: "Year", hi: "साल" },
    paper: { en: "Paper", hi: "पेपर" },
    key: { en: "Key", hi: "की" },
  },
  paper: {
    previous: { en: "‹ {year}", hi: "‹ {year}" },
    allYears: { en: "All years", hi: "सभी साल" },
  },
  otp: {
    heading: { en: "Verify to download", hi: "डाउनलोड के लिए वेरिफाई करें" },
    mobile: { en: "Mobile number", hi: "मोबाइल नंबर" },
    placeholder: { en: "10-digit number", hi: "10 अंकों का नंबर" },
    whatsapp: { en: "Send OTP on WhatsApp", hi: "WhatsApp पर OTP भेजें" },
    sms: { en: "Send by SMS instead", hi: "SMS से भेजें" },
    left: { en: "5 free downloads per number. 5 left.", hi: "हर नंबर पर 5 फ्री डाउनलोड। 5 बाकी हैं।" },
    notNow: { en: "Not now", hi: "अभी नहीं" },
    soon: {
      en: "Downloads are not open yet. We will add the PDF here soon.",
      hi: "डाउनलोड अभी शुरू नहीं हुए हैं। PDF जल्द ही यहां जोड़ दिया जाएगा।",
    },
    invalid: { en: "Enter a 10-digit mobile number.", hi: "10 अंकों का मोबाइल नंबर डालें।" },
  },
  pdf: {
    paper: { en: "Paper", hi: "पेपर" },
    solve: { en: "Solve", hi: "सॉल्व" },
    sample: { en: "Sample", hi: "सैंपल" },
    opening: { en: "Opening...", hi: "खुल रही है..." },
    verified: { en: "Mobile number verified. Tap Solve to open the PDF.", hi: "मोबाइल नंबर वेरिफाई हो गया। PDF खोलने के लिए सॉल्व पर टैप करें।" },
    popupBlocked: { en: "Your browser blocked the new tab. Allow pop-ups for this site and tap Solve again.", hi: "आपके ब्राउज़र ने नया टैब रोक दिया। इस साइट के लिए पॉप-अप की अनुमति दें और सॉल्व पर फिर टैप करें।" },
    sessionExpired: { en: "Your login expired. Verify your mobile number again.", hi: "आपका लॉगिन खत्म हो गया। मोबाइल नंबर दोबारा वेरिफाई करें।" },
    failed: { en: "The PDF did not open. Check your internet and try again.", hi: "PDF नहीं खुली। इंटरनेट चेक करके दोबारा कोशिश करें।" },
    solveNote: { en: "Solve opens after a quick mobile OTP check.", hi: "सॉल्व मोबाइल OTP से वेरिफाई करने के बाद खुलता है।" },
    comingSoon: { en: "Coming soon", hi: "जल्द आ रहा है" },
    comingSoonText: { en: "Papers for this level will be added here soon.", hi: "इस लेवल के पेपर जल्द ही यहां जोड़े जाएंगे।" },
  },
  key: {
    title: { en: "HTET answer key 2026: Level 1, 2 and 3", hi: "HTET आंसर की 2026: लेवल 1, 2 और 3" },
    description: {
      en: "HTET 2026 answer key status, dates and how to check your score for Level 1, 2 and 3.",
      hi: "HTET 2026 आंसर की की स्थिति, तारीखें और अपना स्कोर चेक करने का तरीका, लेवल 1, 2 और 3 के लिए।",
    },
    h1: { en: "HTET Answer Key 2026: Level 1, 2 and 3", hi: "HTET आंसर की 2026: लेवल 1, 2 और 3" },
    intro: {
      en: "Solve opens the answer key after a quick mobile OTP check. Paper and Sample open straight away.",
      hi: "सॉल्व मोबाइल OTP से वेरिफाई करने के बाद आंसर की खोलता है। पेपर और सैंपल सीधे खुलते हैं।",
    },
    soon: { en: "Answer key coming soon", hi: "आंसर की जल्द आ रही है" },
    byLevel: { en: "Download by level", hi: "लेवल के अनुसार डाउनलोड" },
    dates: { en: "Exam dates", hi: "परीक्षा की तारीखें" },
    howTo: { en: "How to check your score", hi: "अपना स्कोर कैसे चेक करें" },
    official: { en: "Official website: bseh.org.in", hi: "आधिकारिक वेबसाइट: bseh.org.in" },
    papersLink: { en: "HTET previous year papers", hi: "HTET पिछले वर्षों के पेपर" },
  },
  article: {
    shortAnswer: { en: "Short answer:", hi: "संक्षेप में:" },
    by: { en: "By [author]", hi: "लेखक: [नाम]" },
    allDates: { en: "HTET 2026: all dates and updates ›", hi: "HTET 2026: सभी तारीखें और अपडेट ›" },
    papersLink: { en: "HTET previous year papers ›", hi: "HTET पिछले वर्षों के पेपर ›" },
  },
} satisfies Record<string, unknown>;

type LevelShort = L10n<string>;

/** Search title and description of a papers list page: one level, optionally one year. */
export function htetListMeta(l: Locale, level: LevelShort, year?: number | null) {
  const fill = (text: string) => text.replace("{level}", pick(level, l)).replace("{year}", String(year ?? ""));
  const copy = HTET_COPY.list;
  return year
    ? { title: fill(pick(copy.yearTitle, l)), description: fill(pick(copy.yearDescription, l)) }
    : { title: fill(pick(copy.levelTitle, l)), description: fill(pick(copy.levelDescription, l)) };
}

export type { L10n };
