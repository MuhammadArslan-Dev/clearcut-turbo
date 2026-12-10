/**
 * IP -> { country, region } with the offline GeoLite data shipped in `geoip-lite` (no network call, nothing leaves the
 * server, the IP is never stored or logged). A lookup is ~15 microseconds; the data file (~110 MB) is loaded once per
 * server process, lazily on first use or earlier through `warmGeo()` (instrumentation.ts) so no learner waits for it.
 * Every failure returns null: onboarding then shows the languages in their usual order.
 */
type GeoResult = { country?: string; region?: string } | null;
type GeoLib = { lookup(ip: string): GeoResult };

let lib: GeoLib | null | undefined;

function load(): GeoLib | null {
  if (lib !== undefined) return lib;
  try {
    // A plain require keeps it out of the bundle: the package reads its data files from its own folder.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    lib = require("geoip-lite") as GeoLib;
  } catch {
    lib = null;
  }
  return lib;
}

export function warmGeo(): void {
  load();
}

export function regionOfIp(ip: string | null): { country: string; region: string } | null {
  if (!ip) return null;
  try {
    const r = load()?.lookup(ip);
    if (!r?.country) return null;
    return { country: r.country, region: r.region ?? "" };
  } catch {
    return null;
  }
}
