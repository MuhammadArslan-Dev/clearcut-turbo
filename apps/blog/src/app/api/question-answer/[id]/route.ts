import { renderRichText } from "@/lib/markdown/render-rich-text";
import { backendServerHeaders } from "@/lib/api/backend-headers";
import type { AnswerPayload } from "@/lib/question-bank/answer-gate";

// The answer + explanation of one question, for a logged-in learner only (phase 188). The question page's HTML never
// contains them. The learner's token is forwarded to the backend (GET /v1/blog/questions/{id}/answer, auth:sanctum),
// which is what decides; this route only renders the explanation markdown + KaTeX on the server so none of that
// ships to the browser. Never cached: the response is per login.

const noStore = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "private, no-store" };
const json = (body: unknown, status: number) => new Response(JSON.stringify(body), { status, headers: noStore });

interface BackendTranslation {
  locale: string;
  correct_option: number;
  explanation: string | null;
  incorrect_explanation: string | null;
}

const html = (text: string | null) => (text?.trim() ? renderRichText(text) : null);

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const locale = new URL(request.url).searchParams.get("locale") ?? "";
  if (!/^[1-9]\d{0,9}$/.test(id) || !/^[a-z]{2,3}(-[A-Za-z]{2,4})?$/.test(locale)) return json({ error: "bad request" }, 400);

  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) return json({ error: "unauthenticated" }, 401);

  const base = process.env.BACKEND_URL;
  if (!base) return json({ error: "unavailable" }, 503);

  let res: Response;
  try {
    res = await fetch(`${base}/v1/blog/questions/${id}/answer`, {
      headers: { Accept: "application/json", Authorization: authorization, ...backendServerHeaders() },
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    return json({ error: "unavailable" }, 503);
  }
  if (res.status === 401) return json({ error: "unauthenticated" }, 401);
  if (res.status === 404) return json({ error: "not found" }, 404);
  if (!res.ok) return json({ error: "unavailable" }, 503);

  const body = (await res.json().catch(() => null)) as { data?: { translations?: BackendTranslation[] } } | null;
  const translations = body?.data?.translations ?? [];
  const t = translations.find((x) => x.locale === locale);
  if (!t) return json({ error: "not found" }, 404);

  const payload: AnswerPayload = {
    correct: Number(t.correct_option) || 0,
    explanationHtml: html(t.explanation),
    incorrectHtml: html(t.incorrect_explanation),
  };
  return json(payload, 200);
}
