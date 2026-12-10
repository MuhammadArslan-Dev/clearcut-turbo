/**
 * The visitor's IP from the proxy headers (the dashboard sits behind Coolify's proxy, so `x-forwarded-for` is set).
 * Pure so it can be reasoned about on its own. Returns null for anything that is not a public address (loopback,
 * private ranges, malformed): the caller then simply does not reorder.
 */
type HeaderGetter = { get(name: string): string | null };

const IPV4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;

function isPrivateV4(ip: string): boolean {
  const m = IPV4.exec(ip);
  if (!m) return false;
  const [a, b] = [Number(m[1]), Number(m[2])];
  return a === 10 || a === 127 || a === 0 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 169 && b === 254) || (a === 100 && b >= 64 && b <= 127);
}

export function clientIpFrom(headers: HeaderGetter): string | null {
  const raw = headers.get("cf-connecting-ip") || headers.get("x-real-ip") || (headers.get("x-forwarded-for") ?? "").split(",")[0] || "";
  let ip = raw.trim();
  if (!ip) return null;
  if (ip.startsWith("::ffff:")) ip = ip.slice(7); // IPv4 mapped into IPv6
  ip = ip.replace(/^\[|\]$/g, "");
  if (IPV4.test(ip)) return isPrivateV4(ip) ? null : ip;
  // IPv6: accept only a plausible global address, never loopback / link-local / unique-local.
  if (!/^[0-9a-f:]+$/i.test(ip) || !ip.includes(":")) return null;
  const lower = ip.toLowerCase();
  if (lower === "::1" || lower.startsWith("fe80:") || lower.startsWith("fc") || lower.startsWith("fd")) return null;
  return ip;
}
