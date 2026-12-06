/** Identity formatting shared by the Personal Details header and the Profile menu header. */

/** "Rohit Kumar" -> "RK"; one word -> its first letter; no name -> "". */
export function initialsOf(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => Array.from(w)[0] ?? "")
    .join("")
    .toUpperCase();
}

/** "+919988776655" / "9988776655" -> "+91 99887 76655"; anything else unchanged. */
export function formatPhone(raw: string) {
  const digits = raw.replace(/\D/g, "");
  const local = digits.length === 12 && digits.startsWith("91") ? digits.slice(2) : digits;
  return local.length === 10 ? `+91 ${local.slice(0, 5)} ${local.slice(5)}` : raw;
}
