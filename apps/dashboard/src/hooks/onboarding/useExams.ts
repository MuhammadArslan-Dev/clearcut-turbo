"use client";
import useSWR, { preload } from "swr";

import { getAuthTokenClient } from "@/lib/auth-token-client";
import { Exam } from "@/types/Exam";

// Phase 184: the token lets the backend add Archived exams for the few preview phones. Without one (or with
// an old one) the backend answers with the normal list, so this never fails a learner who is not on that list.
const fetcher = async (url: string) => {
    const token = getAuthTokenClient();
    const res = await fetch(url, token ? { headers: { Authorization: `Bearer ${token}` } } : undefined);
    if (!res.ok) throw new Error("Failed to fetch exams");
    return res.json();
};

const LARAVEL_API_URL = process.env.NEXT_PUBLIC_LARAVEL_MAIN_BACKEND || "http://clearcutoff-main-backend.test";

// The exams list doesn't vary by UI language (no `lang` in the query) — the
// same key/fetcher is exported so OnboardingWizard can `preload()` it the
// moment the wizard mounts (during the Language step), letting the request
// resolve in the background before ExamStep ever needs it, instead of only
// starting once the user reaches step 2 and staring at a skeleton for it.
export const EXAMS_URL = `${LARAVEL_API_URL}/blog/exam?status=active`;

export function preloadExams() {
    // Fire-and-forget by design (see the comment above) — nothing awaits or
    // reads this call's own return value, so a rejected fetch here (flaky
    // network, an in-app browser like Instagram's WebView with restricted
    // networking) was an unhandled promise rejection reaching Sentry as an
    // uncaught crash (CLEARCUTOFF-NEXTJS-APP-86), even though it changes
    // nothing about the actual onboarding flow: useExams() below still
    // fetches (and can retry/error normally through SWR's own lifecycle)
    // whenever a component actually asks for this data, cache-warm or not.
    preload(EXAMS_URL, fetcher).catch(() => {});
}

export function useExams() {
    const { data, error, isLoading } = useSWR<Exam[]>(EXAMS_URL, fetcher, {
        revalidateOnFocus: false,   // don't refetch on window focus
        dedupingInterval: 60_000,   // 1 min: same key calls are deduped
    });

    return {
        exams: data ?? [],
        loading: isLoading,
        error,
    };
}
