export const num = (n) => (n ?? 0).toLocaleString("en");

export function timeAgo(date) {
  if (!date) return "never";
  const s = Math.round((Date.now() - new Date(date).getTime()) / 1000);
  if (s < 45) return "just now";
  const units = [
    ["year", 31536000],
    ["month", 2592000],
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60],
  ];
  for (const [name, secs] of units) {
    if (s >= secs) {
      const n = Math.floor(s / secs);
      return `${n} ${name}${n > 1 ? "s" : ""} ago`;
    }
  }
  return "just now";
}

export const fmtDate = (date) =>
  date
    ? new Date(date).toLocaleString("en", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "—";

export function fmtUptime(sec) {
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m ${sec % 60}s`;
}

/** One-line description of an Event row */
export function describeEvent({ type, meta = {} }) {
  switch (type) {
    case "session_completed":
      return `${meta.mode} · ${meta.wpm} wpm · ${meta.accuracy}% accuracy · ${meta.wordCount} words`;
    case "set_created":
      return `${meta.words} words, ${meta.sentences} sentences`;
    case "collection_created":
    case "collection_deleted":
      return meta.title || "";
    case "role_changed":
      return `new role: ${meta.role}`;
    case "user_disabled":
    case "user_enabled":
      return meta.email || "";
    case "signup":
      return meta.email || "";
    case "collection_completed":
      return "finished every set";
    case "login":
      return "";
    default:
      return "";
  }
}

/** daisyUI badge colour for an HTTP status */
export const statusBadge = (s) =>
  s >= 500
    ? "badge-error"
    : s >= 400
      ? "badge-warning"
      : s >= 300
        ? "badge-info"
        : "badge-success";
