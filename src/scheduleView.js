// Display helpers for the schedule list.
//
// The timetable is stored as human-readable strings such as "5.00 - 5.50pm".
// These helpers turn those strings into minutes so the UI can show which
// session is running now, dim past sessions and draw the progress bar, and so
// the bell-time offset can be applied to the displayed times.

export const pad2 = (n) => String(n).padStart(2, "0");

// Parse "5.00 - 5.50pm" (also "12.20 - 1.30pm") into minutes since midnight.
export function parseRange(text) {
  const match = String(text || "").match(
    /^\s*(\d{1,2})\.(\d{2})\s*[-\u2013]\s*(\d{1,2})\.(\d{2})\s*(am|pm)\s*$/i,
  );
  if (!match) return null;

  const suffix = match[5].toLowerCase();
  const pmShift = suffix === "pm" ? 12 * 60 : 0;
  const end = ((Number(match[3]) % 12) * 60 + Number(match[4])) + pmShift;
  let start = ((Number(match[1]) % 12) * 60 + Number(match[2])) + pmShift;
  // A range never crosses more than one noon/midnight boundary in this app,
  // so pulling the start back by 12h is enough when it lands after the end.
  if (start > end) start -= 12 * 60;
  return { start, end };
}

// "5.50" style clock used by the timetable.
export function formatClock(minutes) {
  const total = ((minutes % 1440) + 1440) % 1440;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${h % 12 || 12}.${pad2(m)}`;
}

export const periodOf = (minutes) => (minutes >= 720 ? "pm" : "am");

// 24-hour clock, e.g. "19:05".
export function formatClock24(minutes) {
  const total = ((minutes % 1440) + 1440) % 1440;
  return `${pad2(Math.floor(total / 60))}:${pad2(total % 60)}`;
}

// Display a table row, shifted by the offset (in minutes).
export function formatRange(start, end, offsetMinutes = 0) {
  const s = start + offsetMinutes;
  const e = end + offsetMinutes;
  return `${formatClock(s)} - ${formatClock(e)}${periodOf(e)}`;
}

export const isBreak = (event) => /break|notice/i.test(String(event || ""));
