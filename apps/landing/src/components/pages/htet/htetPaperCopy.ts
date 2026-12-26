import { htetPyqPaths, type L10n } from "@/lib/data/htetPapers";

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
    title: { en: "HTET previous year papers by level and year", hi: "HTET पिछले वर्षों के पेपर, लेवल और साल के अनुसार" },
    description: {
      en: "HTET previous year question papers and answer keys, level by level and year by year.",
      hi: "HTET के पिछले वर्षों के प्रश्न पत्र और आंसर की, लेवल और साल के अनुसार।",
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
    sample: { en: "sample questions", hi: "सैंपल प्रश्न" },
    sets: { en: "Set A, B, C, D · Updated [date]", hi: "सेट A, B, C, D · अपडेट [तारीख]" },
    showMore: { en: "Show {n} more questions", hi: "{n} और प्रश्न दिखाएं" },
    downloadPaper: { en: "Download paper PDF", hi: "पेपर PDF डाउनलोड करें" },
    downloadKey: { en: "Download answer key PDF", hi: "आंसर की PDF डाउनलोड करें" },
    freeNote: { en: "5 free downloads. Mobile OTP needed.", hi: "5 फ्री डाउनलोड। मोबाइल OTP ज़रूरी है।" },
    explanation: { en: "Explanation", hi: "व्याख्या" },
    keyHeading: { en: "Answer key", hi: "आंसर की" },
    keyStatus: { en: "Answer key: [Official / Unofficial]", hi: "आंसर की: [आधिकारिक / अनौपचारिक]" },
    keyChecked: { en: "Checked by [reviewer] on [date].", hi: "[समीक्षक] ने [तारीख] को जांचा।" },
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
  key: {
    title: { en: "HTET answer key 2026: Level 1, 2 and 3", hi: "HTET आंसर की 2026: लेवल 1, 2 और 3" },
    description: {
      en: "HTET 2026 answer key status, dates and how to check your score for Level 1, 2 and 3.",
      hi: "HTET 2026 आंसर की की स्थिति, तारीखें और अपना स्कोर चेक करने का तरीका, लेवल 1, 2 और 3 के लिए।",
    },
    h1: { en: "HTET Answer Key 2026: Level 1, 2 and 3", hi: "HTET आंसर की 2026: लेवल 1, 2 और 3" },
    notReleased: { en: "Not released yet.", hi: "अभी जारी नहीं हुई।" },
    byLevel: { en: "Download by level", hi: "लेवल के अनुसार डाउनलोड" },
    dates: { en: "Dates", hi: "तारीखें" },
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

export type { L10n };
