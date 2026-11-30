/**
 * "Focus mode" of the Syllabus Tracker: once an exam is chosen, everything that
 * is not needed to move forward is hidden. The sections stay in the server HTML
 * (SEO); they are only hidden on the client, with a <style> element added to
 * <head> (so no server-rendered attribute changes and hydration is unaffected).
 *
 *   data-cc-aside  hidden in focus mode
 *   data-cc-intro  the wrapper around the title: no padding of its own then
 *   data-cc-title  the <h1>: visually hidden, still the page's one heading
 */
const STYLE_ID = "cc-syllabus-focus";

const FOCUS_CSS =
  "[data-cc-aside]{display:none!important}" +
  "[data-cc-intro]{padding-top:0!important}" +
  // Short steps keep the footer near the bottom (it doesn't jump as a step
  // loads), and the page doesn't shift sideways when the scrollbar comes and goes.
  "html{scrollbar-gutter:stable}#syllabus-tracker-app{min-height:calc(100vh - 168px)}" +
  "[data-cc-title]{position:absolute!important;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}";

export function setSyllabusFocus(on: boolean) {
  const existing = document.getElementById(STYLE_ID);
  if (!on) {
    existing?.remove();
    return;
  }
  if (existing) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = FOCUS_CSS;
  document.head.appendChild(style);
}

/** Inline script for the server HTML: a deep link (/syllabus-tracker/<exam>...)
 * starts in focus mode before the first paint, instead of after hydration. */
export const SYLLABUS_FOCUS_SCRIPT = `if(/\\/syllabus-tracker\\/[^\\/]/.test(location.pathname)){var s=document.createElement("style");s.id=${JSON.stringify(STYLE_ID)};s.textContent=${JSON.stringify(FOCUS_CSS)};document.head.appendChild(s)}`;
