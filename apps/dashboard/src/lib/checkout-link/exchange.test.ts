import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

function setup(opts: { cookie?: string; search?: string; token?: string | null }) {
  const store: Record<string, string> = {};
  if (opts.token) store.auth_token = opts.token;
  const session: Record<string, string> = {};
  const writes: string[] = [];
  const jar = opts.cookie ?? "";
  const doc = { get cookie() { return jar; }, set cookie(v: string) { writes.push(v); } };
  const replaceState = vi.fn();
  vi.stubGlobal("document", doc);
  vi.stubGlobal("window", {
    location: { search: opts.search ?? "", pathname: "/payment/initiated", hash: "" },
    history: { state: null, replaceState },
  });
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store[k] ?? null,
    setItem: (k: string, v: string) => void (store[k] = v),
    removeItem: (k: string) => void delete store[k],
  });
  vi.stubGlobal("sessionStorage", {
    getItem: (k: string) => session[k] ?? null,
    setItem: (k: string, v: string) => void (session[k] = v),
  });
  return { store, doc, writes, replaceState };
}

const ok = (token: string) => ({ ok: true, status: 200, json: async () => ({ data: { token } }) });
const status = (s: number) => ({ ok: s < 400, status: s, json: async () => ({}) });

describe("runCheckoutLinkStep", () => {
  beforeEach(async () => {
    vi.resetModules();
  });
  afterEach(() => vi.unstubAllGlobals());

  it("no code: none, no request", async () => {
    setup({});
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const m = await import("./exchange");
    expect(await m.runCheckoutLinkStep()).toBe("none");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("cookie code, no session: exactly one POST even when called twice (StrictMode), stores token, deletes cookie", async () => {
    const s = setup({ cookie: "cc_lc=goodcode123" });
    const fetchMock = vi.fn().mockResolvedValue(ok("tok-1"));
    vi.stubGlobal("fetch", fetchMock);
    const m = await import("./exchange");
    const [a, b] = await Promise.all([m.runCheckoutLinkStep(), m.runCheckoutLinkStep()]);
    expect([a, b]).toEqual(["signed-in", "signed-in"]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toMatch(/\/v2\/auth\/checkout-link\/exchange$/);
    expect(init.method).toBe("POST");
    expect(init.headers.Authorization).toBeUndefined();
    expect(JSON.parse(init.body)).toEqual({ code: "goodcode123" });
    expect(s.store.auth_token).toBe("tok-1");
    expect(s.writes.some((w) => w.startsWith("cc_lc=; path=/; max-age=0"))).toBe(true);
  });

  it("URL fallback strips lc via replaceState", async () => {
    const s = setup({ search: "?exam_id=a&lc=goodcode123" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(ok("t")));
    const m = await import("./exchange");
    expect(m.captureCheckoutCode()).toBe("goodcode123");
    expect(s.replaceState).toHaveBeenCalledWith(null, "", "/payment/initiated?exam_id=a");
  });

  it("valid session: never exchanges, keeps session", async () => {
    const s = setup({ cookie: "cc_lc=goodcode123", token: "old" });
    const fetchMock = vi.fn().mockResolvedValue(status(200));
    vi.stubGlobal("fetch", fetchMock);
    const m = await import("./exchange");
    expect(await m.runCheckoutLinkStep()).toBe("kept-session");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toMatch(/v1\/auth-user$/);
    expect(s.store.auth_token).toBe("old");
  });

  it("offline probe with session: keeps session, no exchange", async () => {
    setup({ cookie: "cc_lc=goodcode123", token: "old" });
    const fetchMock = vi.fn().mockRejectedValue(new Error("net"));
    vi.stubGlobal("fetch", fetchMock);
    const m = await import("./exchange");
    expect(await m.runCheckoutLinkStep()).toBe("kept-session");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("rejected (401) stale session is replaced by the exchange", async () => {
    const s = setup({ cookie: "cc_lc=goodcode123", token: "stale" });
    const fetchMock = vi.fn().mockResolvedValueOnce(status(401)).mockResolvedValueOnce(ok("fresh"));
    vi.stubGlobal("fetch", fetchMock);
    const m = await import("./exchange");
    expect(await m.runCheckoutLinkStep()).toBe("signed-in");
    expect(s.store.auth_token).toBe("fresh");
  });

  it.each([400, 422, 429, 500])("HTTP %i: failed, one request, no token", async (code) => {
    const s = setup({ cookie: "cc_lc=goodcode123" });
    const fetchMock = vi.fn().mockResolvedValue(status(code));
    vi.stubGlobal("fetch", fetchMock);
    const m = await import("./exchange");
    expect(await m.runCheckoutLinkStep()).toBe("failed");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(s.store.auth_token).toBeUndefined();
  });

  it("network error: failed, no retry", async () => {
    setup({ cookie: "cc_lc=goodcode123" });
    const fetchMock = vi.fn().mockRejectedValue(new Error("net"));
    vi.stubGlobal("fetch", fetchMock);
    const m = await import("./exchange");
    expect(await m.runCheckoutLinkStep()).toBe("failed");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("success body without a token string: failed", async () => {
    setup({ cookie: "cc_lc=goodcode123" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({ data: {} }) }));
    const m = await import("./exchange");
    expect(await m.runCheckoutLinkStep()).toBe("failed");
  });

  it("reload with an already-used code (sessionStorage marker): none", async () => {
    setup({ cookie: "cc_lc=goodcode123" });
    const fetchMock = vi.fn().mockResolvedValue(status(400));
    vi.stubGlobal("fetch", fetchMock);
    let m = await import("./exchange");
    await m.runCheckoutLinkStep();
    // simulated reload: fresh module, same sessionStorage, URL still carries the code
    vi.resetModules();
    
    m = await import("./exchange");
    expect(await m.runCheckoutLinkStep()).toBe("none");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
